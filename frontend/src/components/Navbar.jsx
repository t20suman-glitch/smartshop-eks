import { Link, NavLink } from "react-router-dom";

function Navbar({ cartCount = 0 }) {
  return (
    <header className="navbar">
      <Link to="/" className="brand">
        <span className="brand-icon">S</span>
        SmartShop
      </Link>
      <nav className="nav-links">
        <NavLink to="/">Home</NavLink>
        <NavLink to="/products">Products</NavLink>
        <NavLink to="/orders">My Orders</NavLink>
      </nav>
      <div className="nav-actions">
        <Link to="/login" className="login-link">Login</Link>
        <Link to="/register" className="register-btn">Sign Up</Link>
        <Link to="/cart" className="cart-link">🛒 <span>{cartCount}</span></Link>
      </div>
    </header>
  );
}
export default Navbar;
