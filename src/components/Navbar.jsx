import React from 'react';
import { useAuth } from '../context/AuthContext';
import Button from './Button';

const Navbar = () => {
    const { user, logout } = useAuth();

    return (
        <nav className="glass-panel" style={{ position: 'sticky', top: 0, zIndex: 100, marginBottom: '2rem' }}>
            <div className="container" style={{ height: '70px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <div style={{ width: '32px', height: '32px', background: 'var(--primary)', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <span style={{ fontWeight: 'bold', color: 'white' }}>AI</span>
                    </div>
                    <span style={{ fontSize: '1.25rem', fontWeight: 'bold' }}>GradeGuard</span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    {user ? (
                        <>
                            <span style={{ color: 'var(--text-muted)' }}>Welcome, {user.name}</span>
                            <Button variant="outline" onClick={logout} style={{ padding: '0.5rem 1rem', fontSize: '0.875rem' }}>
                                Logout
                            </Button>
                        </>
                    ) : (
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Assignment & AI Detection Platform</span>
                    )}
                </div>
            </div>
        </nav>
    );
};

export default Navbar;
