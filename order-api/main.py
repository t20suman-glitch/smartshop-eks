import logging
import os
from contextlib import asynccontextmanager
from decimal import Decimal
from datetime import datetime, timezone

import requests

from fastapi import FastAPI, HTTPException, Depends
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from common.observability import setup_observability
from database import Base, engine, get_db
from models import Order
from auth import get_current_user

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    logger.info("Order database tables initialized")
    yield


# FastAPI application
app = FastAPI(title="SmartShop Order API", lifespan=lifespan)


# OpenTelemetry observability
setup_observability("order-api", app)

# Microservice URLs
# Required environment variables: no localhost fallback
PRODUCT_API = os.environ["PRODUCT_API_URL"]


# Order request schema
# user_id is extracted from JWT, not from request body
class OrderRequest(BaseModel):
    product_id: int
    quantity: int = Field(gt=0)


# Format database order response
def order_response(order: Order):
    return {
        "order_id": order.id,
        "user_id": order.user_id,
        "product_id": order.product_id,
        "quantity": order.quantity,
        "total_price": float(order.total_price),
        "status": order.status,
        "created_at": order.created_at.isoformat()
    }


# Home endpoint
@app.get("/")
def home():

    logger.info("Order API home endpoint accessed")

    return {
        "service": "order-api",
        "message": "Order API is running"
    }


# Liveness probe
@app.get("/health/live")
def health_live():

    return {
        "status": "alive"
    }


# Readiness probe
@app.get("/health/ready")
def health_ready(db: Session = Depends(get_db)):

    try:
        db.execute(text("SELECT 1"))

        return {
            "status": "ready",
            "database": "connected"
        }

    except SQLAlchemyError:

        logger.exception("Database readiness check failed")

        raise HTTPException(
            status_code=503,
            detail="Database unavailable"
        )


# Create order - JWT protected
@app.post("/orders", status_code=201)
def create_order(
    order: OrderRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):

    # Extract authenticated user ID from JWT
    user_id = current_user["user_id"]

    logger.info(
        "Creating order for authenticated user: %s",
        user_id
    )

    # Verify product through Product API
    try:

        product_response = requests.get(
            f"{PRODUCT_API}/products/{order.product_id}",
            timeout=5
        )

    except requests.RequestException:

        logger.exception("Product API unavailable")

        raise HTTPException(
            status_code=503,
            detail="Product service unavailable"
        )

    if product_response.status_code == 404:

        raise HTTPException(
            status_code=404,
            detail="Product not found"
        )

    if product_response.status_code != 200:

        raise HTTPException(
            status_code=502,
            detail="Product API returned an error"
        )

    # Extract product details
    try:
        product = product_response.json()

        # Validate stock
        if product["stock"] < order.quantity:

            raise HTTPException(
                status_code=400,
                detail="Insufficient product stock"
            )

        # Calculate total price
        total_price = (
            Decimal(str(product["price"])) * order.quantity
        )

    except (ValueError, TypeError, KeyError):

        logger.exception("Invalid product response")

        raise HTTPException(
            status_code=502,
            detail="Invalid response from Product API"
        )

    # Prepare database order
    new_order = Order(
        user_id=user_id,
        product_id=order.product_id,
        quantity=order.quantity,
        total_price=total_price,
        status="CREATED",
        created_at=datetime.now(timezone.utc)
    )

    # Save order to PostgreSQL
    try:

        db.add(new_order)
        db.commit()
        db.refresh(new_order)

    except Exception:

        db.rollback()

        logger.exception("Failed to create order")

        raise HTTPException(
            status_code=500,
            detail="Failed to create order"
        )

    logger.info(
        "Order created successfully: %s",
        new_order.id
    )

    return order_response(new_order)


# Get authenticated user's orders - JWT protected
@app.get("/orders")
def get_orders(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):

    user_id = current_user["user_id"]

    orders = (
        db.query(Order)
        .filter(Order.user_id == user_id)
        .order_by(Order.id.desc())
        .all()
    )

    return [
        order_response(order)
        for order in orders
    ]


# Get specific order belonging to authenticated user
@app.get("/orders/{order_id}")
def get_order(
    order_id: int,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):

    user_id = current_user["user_id"]

    order = (
        db.query(Order)
        .filter(
            Order.id == order_id,
            Order.user_id == user_id
        )
        .first()
    )

    if not order:

        raise HTTPException(
            status_code=404,
            detail="Order not found"
        )

    return order_response(order)

