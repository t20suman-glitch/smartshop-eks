
import {
  createContext,
  useContext,
  useEffect,
  useState
} from "react";

const CartContext = createContext(null);

const CART_STORAGE_KEY = "smartshop_cart";

export function CartProvider({ children }) {
  const [cart, setCart] = useState(() => {
    try {
      const savedCart = localStorage.getItem(CART_STORAGE_KEY);
      return savedCart ? JSON.parse(savedCart) : [];
    } catch {
      return [];
    }
  });

  // Persist cart between page refreshes.
  useEffect(() => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
  }, [cart]);

  // Add product with stock validation.
  const addToCart = (product) => {
    const stock = Number(product.stock ?? 0);

    if (!Number.isFinite(stock) || stock <= 0) {
      return false;
    }

    const existing = cart.find(
      (item) => item.id === product.id
    );

    if (existing && existing.quantity >= stock) {
      return false;
    }

    setCart((previous) => {
      const current = previous.find(
        (item) => item.id === product.id
      );

      if (current) {
        return previous.map((item) =>
          item.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }

      return [...previous, { ...product, quantity: 1 }];
    });

    return true;
  };

  // Update product quantity.
  const updateQuantity = (productId, quantity) => {
    const item = cart.find(
      (product) => product.id === productId
    );

    if (!item) return false;

    const stock = Number(item.stock ?? 0);

    if (
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > stock
    ) {
      return false;
    }

    setCart((previous) =>
      previous.map((product) =>
        product.id === productId
          ? { ...product, quantity }
          : product
      )
    );

    return true;
  };

  // Remove product.
  const removeFromCart = (productId) => {
    setCart((previous) =>
      previous.filter((item) => item.id !== productId)
    );
  };

  // Clear cart after successful checkout.
  const clearCart = () => {
    setCart([]);
  };

  const cartCount = cart.reduce(
    (total, item) => total + item.quantity,
    0
  );

  const cartTotal = cart.reduce(
    (total, item) =>
      total + Number(item.price) * item.quantity,
    0
  );

  return (
    <CartContext.Provider
      value={{
        cart,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
        cartCount,
        cartTotal
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}

