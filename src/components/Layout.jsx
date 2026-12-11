import React from 'react';
import Navbar from './Navbar';

const Layout = ({ children }) => {
    return (
        <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
            <Navbar />
            <main className="container" style={{ flex: 1, paddingBottom: '2rem' }}>
                {children}
            </main>
            <footer style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)', borderTop: '1px solid var(--border)', marginTop: 'auto' }}>
                <p>© 2025 GradeGuard. AI-Powered Academic Integrity.</p>
            </footer>
        </div>
    );
};

export default Layout;
