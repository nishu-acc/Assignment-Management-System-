import React from 'react';

const Input = ({ label, className = '', ...props }) => {
    return (
        <div className={`input-group ${className}`} style={{ marginBottom: '1rem' }}>
            {label && (
                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 500, color: 'var(--text-muted)' }}>
                    {label}
                </label>
            )}
            <input className="input-field" {...props} />
        </div>
    );
};

export default Input;
