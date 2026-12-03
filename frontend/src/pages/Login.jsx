import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api, { AUTH_TOKEN_KEY } from "../services/api";

function Login() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    username_or_email: "",
    password: ""
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setLoading(true);

    try {
      const response = await api.post("/login", form);

      const { access_token } = response.data;

      if (!access_token) {
        throw new Error("Login response did not contain an access token.");
      }

      sessionStorage.setItem(AUTH_TOKEN_KEY, access_token);

      // Verify the token against the User API.
      await api.get("/users/me");

      navigate("/products");

    } catch (err) {
      sessionStorage.removeItem(AUTH_TOKEN_KEY);

      setError(
        err.response?.data?.detail ||
        err.message ||
        "Login failed. Please check your credentials and try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <form className="auth-card" onSubmit={handleSubmit}>
        <span className="section-label">WELCOME BACK</span>
        <h1>Login to SmartShop</h1>
        <p>Access your account and continue shopping.</p>

        {error && <p role="alert">{error}</p>}

        <label>Email Address or Username</label>
        <input
          type="text"
          name="username_or_email"
          placeholder="Enter email or username"
          value={form.username_or_email}
          onChange={handleChange}
          autoComplete="username"
          required
        />

        <label>Password</label>
        <input
          type="password"
          name="password"
          placeholder="Enter password"
          value={form.password}
          onChange={handleChange}
          autoComplete="current-password"
          required
        />

        <button className="auth-submit" type="submit" disabled={loading}>
          {loading ? "Logging in..." : "Login"}
        </button>

        <p className="auth-footer">
          Don't have an account? <Link to="/register">Register</Link>
        </p>
      </form>
    </div>
  );
}

export default Login;
