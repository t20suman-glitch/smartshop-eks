import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Depends
from pydantic import BaseModel, Field
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from common.observability import setup_observability
from database import Base, SessionLocal, engine, get_db
import models

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    sample_products = [
        {"name": "Wireless Headphones", "price": 2499, "stock": 10},
        {"name": "Smart Watch", "price": 3999, "stock": 8},
        {"name": "Classic Sneakers", "price": 1999, "stock": 15},
        {"name": "Travel Backpack", "price": 1499, "stock": 12},
    ]

    with SessionLocal() as db:
        if db.query(models.Product).first() is None:
            db.add_all(
                models.Product(**product)
                for product in sample_products
            )
            db.commit()
            logger.info("Inserted %d sample products", len(sample_products))

    logger.info("Product database tables initialized")
    yield


app = FastAPI(
    title="SmartShop Product API",
    lifespan=lifespan
)

setup_observability("product-api", app)


class ProductCreate(BaseModel):
    name: str = Field(min_length=1, max_length=150)
    price: float = Field(gt=0)
    stock: int = Field(ge=0)


class ProductUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=150)
    price: float | None = Field(default=None, gt=0)
    stock: int | None = Field(default=None, ge=0)


def product_response(product):
    return {
        "id": product.id,
        "name": product.name,
        "price": float(product.price),
        "stock": product.stock
    }


@app.get("/")
def home():
    logger.info("Product API home endpoint accessed")
    return {
        "service": "product-api",
        "message": "Product API is running"
    }


@app.get("/health/live")
@app.get("/health")
def health_live():
    return {"status": "alive"}


@app.get("/health/ready")
def health_ready(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))
    except SQLAlchemyError:
        logger.exception("Product database readiness check failed")
        raise HTTPException(status_code=503, detail="Database unavailable")

    return {"status": "ready", "database": "connected"}


@app.get("/products")
def get_products(db: Session = Depends(get_db)):
    products = db.query(models.Product).all()
    return [product_response(p) for p in products]


@app.get("/products/{product_id}")
def get_product(product_id: int, db: Session = Depends(get_db)):
    product = db.query(models.Product).filter(
        models.Product.id == product_id
    ).first()

    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    return product_response(product)


@app.post("/products", status_code=201)
def create_product(
    product: ProductCreate,
    db: Session = Depends(get_db)
):
    new_product = models.Product(**product.model_dump())

    db.add(new_product)
    db.commit()
    db.refresh(new_product)

    logger.info("Product created: %s", new_product.id)

    return product_response(new_product)


@app.put("/products/{product_id}")
def update_product(
    product_id: int,
    product_data: ProductUpdate,
    db: Session = Depends(get_db)
):
    product = db.query(models.Product).filter(
        models.Product.id == product_id
    ).first()

    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    updates = product_data.model_dump(exclude_unset=True)

    for key, value in updates.items():
        setattr(product, key, value)

    db.commit()
    db.refresh(product)

    return product_response(product)


@app.delete("/products/{product_id}")
def delete_product(product_id: int, db: Session = Depends(get_db)):
    product = db.query(models.Product).filter(
        models.Product.id == product_id
    ).first()

    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    deleted_product = product_response(product)

    db.delete(product)
    db.commit()

    return {
        "message": "Product deleted",
        "product": deleted_product
    }
