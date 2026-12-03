import { Link } from "react-router-dom";
import ProductCard from "../components/ProductCard";
import { useCart } from "../context/CartContext";

const products = [
  { id: 1, name: "Wireless Headphones", category: "Electronics", price: 2499, rating: 4.8, badge: "Best Seller", image: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600" },
  { id: 2, name: "Smart Watch", category: "Electronics", price: 3999, rating: 4.6, badge: "Popular", image: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600" },
  { id: 3, name: "Classic Sneakers", category: "Fashion", price: 1999, rating: 4.5, badge: "Trending", image: "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600" },
  { id: 4, name: "Travel Backpack", category: "Accessories", price: 1499, rating: 4.7, badge: "", image: "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=600" }
];

function Home() {
  const { addToCart } = useCart();

  return (
    <main>
      <section className="hero">
        <div className="hero-content">
          <span className="hero-tag">WELCOME TO SMARTSHOP</span>
          <h1>Shopping made <span>smarter.</span></h1>
          <p>Discover quality products, amazing deals and a better shopping experience.</p>
          <Link to="/products" className="hero-btn">Explore Products →</Link>
        </div>
        <div className="hero-visual">
          <div className="hero-circle"><span>🛍️</span></div>
          <div className="hero-floating-card">
            <strong>Smart Deals</strong>
            <small>Great products. Great prices.</small>
          </div>
        </div>
      </section>

      <section className="features">
        <div>🚚 <strong>Fast Delivery</strong><small>Quick doorstep delivery</small></div>
        <div>🔒 <strong>Secure Shopping</strong><small>Safe shopping experience</small></div>
        <div>💎 <strong>Quality Products</strong><small>Products you'll love</small></div>
      </section>

      <section className="products-section">
        <div className="section-heading">
          <div><span className="section-label">OUR COLLECTION</span><h2>Featured Products</h2></div>
          <Link to="/products">View all →</Link>
        </div>
        <div className="product-grid">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} onAddToCart={addToCart} />
          ))}
        </div>
      </section>

      <section className="offer-banner">
        <div>
          <span>SMARTSHOP SPECIAL</span>
          <h2>Your next favourite product is waiting.</h2>
          <p>Explore our collection and find something you love.</p>
          <Link to="/products">Shop Now →</Link>
        </div>
        <span className="offer-emoji">🎁</span>
      </section>
    </main>
  );
}
export default Home;
