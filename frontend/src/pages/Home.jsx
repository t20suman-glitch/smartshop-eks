import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ProductCard from "../components/ProductCard";
import { useCart } from "../context/CartContext";
import api from "../services/api";

const defaultImage =
  "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600";

function Home() {
  const { addToCart } = useCart();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const response = await api.get("/products");
        if (!Array.isArray(response.data)) {
          throw new Error("Invalid products API response");
        }
        setProducts(response.data.slice(0, 4).map((product) => ({
          ...product,
          category: product.category || "General",
          rating: product.rating ?? 0,
          image: product.image || defaultImage
        })));
      } catch (err) {
        console.error("Failed to fetch featured products:", err);
        setError(
          err.response?.data?.detail ||
          "Unable to load featured products."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchProducts();
  }, []);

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
        {loading ? (
          <p>Loading products...</p>
        ) : error ? (
          <p role="alert">{error}</p>
        ) : products.length === 0 ? (
          <p>No products are available yet.</p>
        ) : (
          <div className="product-grid">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} onAddToCart={addToCart} />
            ))}
          </div>
        )}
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
