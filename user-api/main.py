import logging
from contextlib import asynccontextmanager
from dotenv import load_dotenv
from pathlib import Path
import os
from datetime import datetime, timedelta, timezone

import jwt
from pwdlib import PasswordHash
from sqlalchemy import select, or_, text
from sqlalchemy.exc import IntegrityError, SQLAlchemyError

from fastapi import FastAPI, HTTPException, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, Field

from common.observability import setup_observability
from database import Base, engine, get_db
from sqlalchemy.orm import Session
from models import User

logger = logging.getLogger(__name__)

# Application configuration
# Load environment variables from project root
BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    logger.info("User database tables initialized")
    yield


app = FastAPI(title="SmartShop User API", lifespan=lifespan)
setup_observability("user-api", app)


# JWT configuration
JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY")
JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30

security = HTTPBearer()

# Password hashing
password_hash = PasswordHash.recommended()


# Request models
class UserRegister(BaseModel):
    username: str = Field(min_length=3, max_length=50)
    email: str = Field(min_length=5, max_length=255)
    password: str = Field(min_length=8)


class UserLogin(BaseModel):
    username_or_email: str
    password: str


# Safe user response
def public_user(user: User):
    return {
        "id": user.id,
        "username": user.username,
        "email": user.email
    }


# JWT creation
def create_access_token(user: User):

    if not JWT_SECRET_KEY:
        raise HTTPException(
            status_code=500,
            detail="JWT_SECRET_KEY is not configured"
        )

    expire = datetime.now(timezone.utc) + timedelta(
        minutes=ACCESS_TOKEN_EXPIRE_MINUTES
    )

    payload = {
        "sub": str(user.id),
        "user_id": user.id,
        "exp": expire
    }

    return jwt.encode(
        payload,
        JWT_SECRET_KEY,
        algorithm=JWT_ALGORITHM
    )


# JWT verification and database user lookup
def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db)
):

    if not JWT_SECRET_KEY:
        raise HTTPException(
            status_code=500,
            detail="JWT_SECRET_KEY is not configured"
        )

    token = credentials.credentials

    try:
        payload = jwt.decode(
            token,
            JWT_SECRET_KEY,
            algorithms=[JWT_ALGORITHM]
        )

        user_id = payload.get("user_id")

        if not isinstance(user_id, int):
            raise HTTPException(
                status_code=401,
                detail="Invalid authentication credentials"
            )

    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired token"
        )

    current_user = db.get(User, user_id)

    if not current_user:
        raise HTTPException(
            status_code=401,
            detail="User no longer exists"
        )

    return current_user


# Welcome endpoint
@app.get("/")
def home():
    logger.info("User API home endpoint accessed")

    return {
        "service": "user-api",
        "message": "User API is running"
    }


# Kubernetes health checks
@app.get("/health/live")
def health_live():
    return {"status": "alive"}


@app.get("/health/ready")
def health_ready(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))
    except SQLAlchemyError:
        logger.exception("User database readiness check failed")
        raise HTTPException(status_code=503, detail="Database unavailable")

    return {"status": "ready", "database": "connected"}


# Register user in PostgreSQL
@app.post("/users", status_code=201)
def create_user(
    user: UserRegister,
    db: Session = Depends(get_db)
):

    username = user.username.strip()
    email = user.email.strip().lower()

    if len(username) < 3:
        raise HTTPException(
            status_code=422,
            detail="Username must contain at least 3 characters"
        )

    existing_user = db.scalar(
        select(User).where(
            or_(
                User.username == username,
                User.email == email
            )
        )
    )

    if existing_user:
        if existing_user.username == username:
            raise HTTPException(
                status_code=409,
                detail="Username already exists"
            )

        raise HTTPException(
            status_code=409,
            detail="Email already registered"
        )

    hashed_password = password_hash.hash(user.password)

    new_user = User(
        username=username,
        email=email,
        hashed_password=hashed_password
    )

    try:
        db.add(new_user)
        db.commit()
        db.refresh(new_user)

    except IntegrityError:
        db.rollback()

        raise HTTPException(
            status_code=409,
            detail="Username or email already exists"
        )

    except SQLAlchemyError:
        db.rollback()
        logger.exception("Database error during registration")

        raise HTTPException(
            status_code=500,
            detail="Unable to register user"
        )

    logger.info("New user registered: %s", new_user.username)

    return {
        "message": "User registered successfully",
        "user": public_user(new_user)
    }


# Login and generate JWT
@app.post("/login")
def login(
    credentials: UserLogin,
    db: Session = Depends(get_db)
):

    identifier = credentials.username_or_email.strip()

    user = db.scalar(
        select(User).where(
            or_(
                User.username == identifier,
                User.email == identifier.lower()
            )
        )
    )

    if not user or not password_hash.verify(
        credentials.password,
        user.hashed_password
    ):
        raise HTTPException(
            status_code=401,
            detail="Invalid username/email or password"
        )

    access_token = create_access_token(user)

    logger.info("User logged in: %s", user.username)

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "expires_in": ACCESS_TOKEN_EXPIRE_MINUTES * 60
    }


# Get current logged-in user
@app.get("/users/me")
def get_my_profile(
    current_user: User = Depends(get_current_user)
):
    return public_user(current_user)


# Get all users - protected
@app.get("/users")
def get_users(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):

    users = db.scalars(
        select(User).order_by(User.id)
    ).all()

    return [
        public_user(user)
        for user in users
    ]


# Get specific user - protected
@app.get("/users/{username}")
def get_user(
    username: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):

    user = db.scalar(
        select(User).where(User.username == username)
    )

    if not user:
        raise HTTPException(
            status_code=404,
            detail="User not found"
        )

    return public_user(user)
