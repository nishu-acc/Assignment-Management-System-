import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const ProtectedRoute = ({ children, requiredRole }) => {
    const { user, initializing } = useAuth();

    // Show loading state while checking authentication
    if (initializing) {
        return (
            <div style={{
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                minHeight: '100vh',
                flexDirection: 'column',
                gap: '1rem'
            }}>
                <div className="spinner" style={{
                    width: '40px',
                    height: '40px',
                    border: '4px solid var(--surface)',
                    borderTop: '4px solid var(--primary)',
                    borderRadius: '50%',
                    animation: 'spin 1s linear infinite'
                }}></div>
                <p style={{ color: 'var(--text-muted)' }}>Loading...</p>
            </div>
        );
    }

    // Not authenticated - redirect to home
    if (!user) {
        return <Navigate to="/" replace />;
    }

    // Authenticated but wrong role - redirect to correct dashboard
    if (requiredRole && user.role !== requiredRole) {
        const correctPath = user.role === 'student' ? '/student/dashboard' : '/teacher/dashboard';
        return <Navigate to={correctPath} replace />;
    }

    // Authenticated and correct role - render children
    return children;
};

export default ProtectedRoute;
