import { useState } from "react";
import { Link } from "react-router-dom";
import { useCart } from "../context/CartContext";
import api, { AUTH_TOKEN_KEY } from "../services/api";

function Cart() {
  const {
    cart,
    updateQuantity,
    removeFromCart,
    cartTotal
  } = useCart();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [results, setResults] = useState([]);

  const formatPrice = (price) =>
    `₹${Number(price).toLocaleString("en-IN")}`;

  const handleCheckout = async () => {
    setError("");
    setResults([]);

    if (!sessionStorage.getItem(AUTH_TOKEN_KEY)) {
      setError("Please login before placing your order.");
      return;
    }

    if (!cart.length) return;

    setLoading(true);

    const successful = [];
    const failed = [];

    try {
      // Order API accepts one product per request.
      for (const item of [...cart]) {
        try {
          const response = await api.post("/orders", {
            product_id: item.id,
            quantity: item.quantity
          });

          successful.push({
            product: item.name,
            orderId: response.data.order_id
          });

          // Remove only successfully ordered products.
          removeFromCart(item.id);

        } catch (err) {
          failed.push({
            product: item.name,
            message:
              err.response?.data?.detail ||
              "Order could not be placed."
          });
        }
      }

      setResults([
        ...successful.map((item) => ({
          type: "success",
          message: `${item.product}: Order #${item.orderId} created`
        })),
        ...failed.map((item) => ({
          type: "error",
          message: `${item.product}: ${item.message}`
        }))
      ]);

    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="page-container">
      <div className="page-heading">
        <span className="section-label">YOUR SHOPPING BAG</span>
        <h1>Shopping Cart</h1>
        <p>Review your products before checkout.</p>
      </div>

      {error && (
        <p role="alert" className="cart-error">
          {error} <Link to="/login">Login here</Link>
        </p>
      )}

      {results.map((result, index) => (
        <p
          key={index}
          role="status"
          className={
            result.type === "success"
              ? "cart-success"
              : "cart-error"
          }
        >
          {result.message}
        </p>
      ))}

      {cart.length === 0 ? (
        <div className="empty-orders">
          <span>🛒</span>
          <h2>Your cart is empty</h2>
          <p>Discover products and add them to your cart.</p>
          <Link to="/products" className="primary-btn">
            Continue Shopping
          </Link>
        </div>
      ) : (
        <div className="cart-layout">
          <div className="cart-items">
            {cart.map((item) => (
              <div className="cart-item" key={item.id}>
                <img
                  src={item.image}
                  alt={item.name}
                />

                <div className="cart-item-info">
                  <h3>{item.name}</h3>

                  <p>{formatPrice(item.price)}</p>

                  <small>
                    {item.stock} available
                  </small>

                  <div className="quantity-controls">
                    <button
                      type="button"
                      disabled={loading || item.quantity <= 1}
                      onClick={() =>
                        updateQuantity(item.id, item.quantity - 1)
                      }
                    >
                      −
                    </button>

                    <span>{item.quantity}</span>

                    <button
                      type="button"
                      disabled={
                        loading ||
                        item.quantity >= Number(item.stock)
                      }
                      onClick={() =>
                        updateQuantity(item.id, item.quantity + 1)
                      }
                    >
                      +
                    </button>
                  </div>

                  <button
                    type="button"
                    className="remove-cart-item"
                    disabled={loading}
                    onClick={() => removeFromCart(item.id)}
                  >
                    Remove
                  </button>
                </div>

                <strong>
                  {formatPrice(
                    Number(item.price) * item.quantity
                  )}
                </strong>
              </div>
            ))}
          </div>

          <aside className="cart-summary">
            <h2>Order Summary</h2>

            <div>
              <span>Items</span>
              <strong>{cart.length}</strong>
            </div>

            <div>
              <span>Subtotal (estimated)</span>
              <strong>{formatPrice(cartTotal)}</strong>
            </div>

            <div className="cart-total">
              <span>Estimated Total</span>
              <strong>{formatPrice(cartTotal)}</strong>
            </div>

            <small>
              Final prices and stock are validated by the backend.
            </small>

            <button
              type="button"
              className="checkout-btn"
              onClick={handleCheckout}
              disabled={loading || cart.length === 0}
            >
              {loading ? "Processing Orders..." : "Place Order"}
            </button>

            <Link to="/products">
              Continue Shopping
            </Link>
          </aside>
        </div>
      )}
    </section>
  );
}

export default Cart;
