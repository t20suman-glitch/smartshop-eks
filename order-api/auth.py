import os
from pathlib import Path

import jwt
from dotenv import load_dotenv

from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials


# Load root .env for local development.
# In EKS, the environment variable comes from Kubernetes Secret.
PROJECT_ROOT = Path(__file__).resolve().parent.parent
load_dotenv(PROJECT_ROOT / ".env")

JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY")
JWT_ALGORITHM = "HS256"

security = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security)
):
    # Check JWT secret configuration
    if not JWT_SECRET_KEY:
        raise HTTPException(
            status_code=500,
            detail="JWT_SECRET_KEY is not configured"
        )

    # Check Authorization header
    if credentials is None:
        raise HTTPException(
            status_code=401,
            detail="Authentication required"
        )

    try:
        # Verify JWT signature and expiration
        payload = jwt.decode(
            credentials.credentials,
            JWT_SECRET_KEY,
            algorithms=[JWT_ALGORITHM],
            options={
                "require": ["exp", "sub", "user_id"]
            }
        )

        user_id = payload.get("user_id")
        subject = payload.get("sub")

        # Validate user identity claims
        if type(user_id) is not int or user_id <= 0:
            raise HTTPException(
                status_code=401,
                detail="Invalid user ID in token"
            )

        if subject != str(user_id):
            raise HTTPException(
                status_code=401,
                detail="Invalid token subject"
            )

        return {
            "user_id": user_id
        }

    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired token"
        )
