import { Link } from "react-router-dom";

function Orders() {
  return (
    <section className="page-container">
      <div className="page-heading">
        <span className="section-label">YOUR SHOPPING ACTIVITY</span>
        <h1>My Orders</h1>
        <p>Track and manage your purchases.</p>
      </div>
      <div className="empty-orders">
        <span>📦</span>
        <h2>No orders yet</h2>
        <p>Your orders will appear here after you make a purchase.</p>
        <Link to="/products" className="hero-btn">Start Shopping</Link>
      </div>
    </section>
  );
}
export default Orders;
