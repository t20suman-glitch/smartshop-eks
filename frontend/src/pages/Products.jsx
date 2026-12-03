
import { useEffect, useState } from "react";
import ProductCard from "../components/ProductCard";
import { useCart } from "../context/CartContext";
import api from "../services/api";

const defaultImage =
  "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600";

function Products() {
  const { addToCart } = useCart();

  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await api.get("/products");

        const data = Array.isArray(response.data)
          ? response.data
          : response.data.products;

        if (!Array.isArray(data)) {
          throw new Error("Invalid products API response");
        }

        const formattedProducts = data.map((product) => ({
          ...product,
          category: product.category || "General",
          rating: product.rating ?? 0,
          image: product.image || defaultImage,
        }));

        setProducts(formattedProducts);
      } catch (err) {
        console.error("Failed to fetch products:", err);
        setError(
          err.response?.data?.detail ||
          "Unable to load products. Please try again later."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchProducts();
  }, []);

  const filtered = products.filter((product) =>
    product.name.toLowerCase().includes(search.toLowerCase()) &&
    (category === "All" || product.category === category)
  );

  return (
    <section className="page-container">
      <div className="page-heading">
        <span className="section-label">DISCOVER SMARTSHOP</span>
        <h1>Our Products</h1>
        <p>Find the perfect products for your everyday needs.</p>
      </div>

      <input
        className="search-input"
        placeholder="Search products..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      <div className="category-filters">
        {["All", ...new Set(products.map((product) => product.category))].map((item) => (
          <button
            key={item}
            className={category === item ? "active-filter" : ""}
            onClick={() => setCategory(item)}
          >
            {item}
          </button>
        ))}
      </div>

      {loading ? (
        <p>Loading products...</p>
      ) : error ? (
        <p>{error}</p>
      ) : (
        <div className="product-grid">
          {filtered.length ? (
            filtered.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onAddToCart={addToCart}
              />
            ))
          ) : (
            <p>No products found.</p>
          )}
        </div>
      )}
    </section>
  );
}

export default Products;

