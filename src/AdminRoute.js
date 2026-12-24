import React from "react";
import { Navigate, useLocation } from "react-router-dom";

const getTokenRole = (token) => {
  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const decoded = JSON.parse(window.atob(payload.padEnd(Math.ceil(payload.length / 4) * 4, "=")));
    return decoded.role;
  } catch {
    return null;
  }
};

export default function AdminRoute({ children }) {
  const location = useLocation();
  const token = localStorage.getItem("token");
  if (!token) {
    localStorage.setItem("intendedPath", location.pathname);
    return <Navigate to="/" replace />;
  }
  if (getTokenRole(token) !== "Admin") return <Navigate to="/home" replace />;
  return children;
}
