import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api, { AUTH_TOKEN_KEY } from "../services/api";

function Orders() {
  const isLoggedIn = Boolean(sessionStorage.getItem(AUTH_TOKEN_KEY));
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(isLoggedIn);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isLoggedIn) {
      return;
    }

    const fetchOrders = async () => {
      try {
        const response = await api.get("/orders");
        if (!Array.isArray(response.data)) {
          throw new Error("Invalid orders API response");
        }
        setOrders(response.data);
      } catch (err) {
        console.error("Failed to fetch orders:", err);
        setError(
          err.response?.data?.detail ||
          "Unable to load orders. Please try again later."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchOrders();
  }, [isLoggedIn]);

  return (
    <section className="page-container">
      <div className="page-heading">
        <span className="section-label">YOUR SHOPPING ACTIVITY</span>
        <h1>My Orders</h1>
        <p>Track and manage your purchases.</p>
      </div>
      {loading ? (
        <p>Loading orders...</p>
      ) : error ? (
        <p role="alert">{error}</p>
      ) : !isLoggedIn ? (
        <div className="empty-orders">
          <span>🔒</span>
          <h2>Login to view your orders</h2>
          <p>Your order history is available after you sign in.</p>
          <Link to="/login" className="hero-btn">Login</Link>
        </div>
      ) : orders.length === 0 ? (
        <div className="empty-orders">
          <span>📦</span>
          <h2>No orders yet</h2>
          <p>Your orders will appear here after you make a purchase.</p>
          <Link to="/products" className="hero-btn">Start Shopping</Link>
        </div>
      ) : (
        <div className="orders-list">
          {orders.map((order) => (
            <article className="cart-item" key={order.order_id}>
              <div className="cart-item-info">
                <h3>Order #{order.order_id}</h3>
                <p>Product #{order.product_id} · Quantity: {order.quantity}</p>
                <small>
                  {new Date(order.created_at).toLocaleString()} · {order.status}
                </small>
              </div>
              <strong>₹{Number(order.total_price).toLocaleString("en-IN")}</strong>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
export default Orders;
