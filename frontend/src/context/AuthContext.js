// ─────────────────────────────────────────────────────────────
//  AuthContext  –  global auth state (user, token, login/logout)
// ─────────────────────────────────────────────────────────────
import React, { createContext, useContext, useState, useEffect } from "react";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const storedToken = localStorage.getItem("dv_token");
    const storedUser = localStorage.getItem("dv_user");
    if (storedToken && storedUser) {
      setToken(storedToken);
      setUser(JSON.parse(storedUser));
    }
    setLoading(false);
  }, []);

  const login = (userData, jwt) => {
    setUser(userData);
    setToken(jwt);
    localStorage.setItem("dv_token", jwt);
    localStorage.setItem("dv_user", JSON.stringify(userData));
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem("dv_token");
    localStorage.removeItem("dv_user");
  };

  const isDoctor = user?.role === "doctor";

  return (
    <AuthContext.Provider
      value={{ user, token, login, logout, loading, isDoctor, isAdmin: isDoctor }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
