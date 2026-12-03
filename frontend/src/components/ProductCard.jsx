import { useCart } from "../context/CartContext";

function ProductCard({ product, onAddToCart }) {
  const { cart } = useCart();

  const stock = Number(product.stock ?? 0);
  const cartItem = cart.find((item) => item.id === product.id);
  const quantityInCart = cartItem?.quantity ?? 0;

  const outOfStock = !Number.isFinite(stock) || stock <= 0;
  const stockLimitReached = quantityInCart >= stock;

  return (
    <div className="product-card">
      <div className="product-image">
        <img src={product.image} alt={product.name} />
        {product.badge && (
          <span className="product-badge">{product.badge}</span>
        )}
      </div>

      <div className="product-info">
        <span className="product-category">{product.category}</span>

        <h3>{product.name}</h3>

        <div className="product-rating">
          ⭐ {product.rating}
        </div>

        <p>
          {outOfStock ? "Out of Stock" : `${stock} available`}
        </p>

        <div className="product-bottom">
          <strong>
            ₹{Number(product.price).toLocaleString("en-IN")}
          </strong>

          <button
            onClick={() => onAddToCart(product)}
            disabled={outOfStock || stockLimitReached}
          >
            {outOfStock
              ? "Out of Stock"
              : stockLimitReached
                ? "Stock Limit Reached"
                : "Add to Cart"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default ProductCard;
