import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';

const ProtectedRoute = ({ children }) => {
    const token = localStorage.getItem('token');
    const location = useLocation();

    if (!token) {
        localStorage.setItem('intendedPath', location.pathname);
        return <Navigate to="/" replace />;
    }

    return children;
};

export default ProtectedRoute;
