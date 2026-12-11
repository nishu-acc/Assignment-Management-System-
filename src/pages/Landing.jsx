import React, { useState } from 'react';
import Button from '../components/Button';
import Card from '../components/Card';
import Input from '../components/Input';
import { useAuth } from '../context/AuthContext';

const Landing = () => {
    const { login, register, loading } = useAuth();
    const [mode, setMode] = useState('login'); // 'login' or 'register'
    const [role, setRole] = useState('student'); // 'student' or 'teacher'

    // Form data
    const [formData, setFormData] = useState({
        email: '',
        password: '',
        name: '',
        usn: '',
        branch: '',
        year: '',
        section: '',
        subjectCode: ''
    });

    const handleInputChange = (e) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        try {
            if (mode === 'login') {
                // Login
                await login(formData.email, formData.password);
            } else {
                // Register
                const profileData = {
                    name: formData.name.trim(),
                    role: role,
                    ...(role === 'student' ? {
                        usn: formData.usn.trim(),
                        branch: formData.branch.trim(),
                        year: formData.year.trim(),
                        section: formData.section.trim()
                    } : {
                        subjectCode: formData.subjectCode.trim().toUpperCase(),
                        year: formData.year.trim(),
                        section: formData.section.trim()
                    })
                };

                await register(formData.email, formData.password, profileData);
            }
        } catch (error) {
            // Error handling is done in AuthContext with toast notifications
            console.error('Auth error:', error);
        }
    };

    const resetForm = () => {
        setFormData({
            email: '',
            password: '',
            name: '',
            usn: '',
            branch: '',
            year: '',
            section: '',
            subjectCode: ''
        });
    };

    const toggleMode = () => {
        setMode(mode === 'login' ? 'register' : 'login');
        resetForm();
    };

    return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '80vh', textAlign: 'center' }}>
            <div className="animate-fade-in" style={{ maxWidth: '500px', width: '100%', padding: '0 1rem' }}>
                <h1 className="gradient-text" style={{ fontSize: '3.5rem', fontWeight: 800, marginBottom: '1rem', lineHeight: 1.1 }}>
                    Academic Integrity,<br />Modernized.
                </h1>
                <p style={{ fontSize: '1.125rem', color: 'var(--text-muted)', marginBottom: '3rem' }}>
                    The advanced platform for assignment submission and AI-powered plagiarism detection.
                </p>

                <Card className="glass-panel" style={{ padding: '2rem', textAlign: 'left' }}>
                    <h3 style={{ marginBottom: '1.5rem', textAlign: 'center' }}>
                        {mode === 'login' ? 'Welcome Back' : 'Create Account'}
                    </h3>

                    <form onSubmit={handleSubmit}>
                        {mode === 'register' && (
                            <>
                                <div style={{ marginBottom: '1rem' }}>
                                    <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 500, color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                                        I am a:
                                    </label>
                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                                        <Button
                                            type="button"
                                            variant={role === 'student' ? 'primary' : 'outline'}
                                            onClick={() => setRole('student')}
                                            style={{ width: '100%' }}
                                        >
                                            Student
                                        </Button>
                                        <Button
                                            type="button"
                                            variant={role === 'teacher' ? 'primary' : 'outline'}
                                            onClick={() => setRole('teacher')}
                                            style={{ width: '100%' }}
                                        >
                                            Teacher
                                        </Button>
                                    </div>
                                </div>

                                <Input
                                    type="text"
                                    name="name"
                                    placeholder="Full Name"
                                    value={formData.name}
                                    onChange={handleInputChange}
                                    required
                                    style={{ marginBottom: '0.75rem' }}
                                />
                            </>
                        )}

                        <Input
                            type="email"
                            name="email"
                            placeholder="Email"
                            value={formData.email}
                            onChange={handleInputChange}
                            required
                            style={{ marginBottom: '0.75rem' }}
                        />

                        <Input
                            type="password"
                            name="password"
                            placeholder="Password (min 6 characters)"
                            value={formData.password}
                            onChange={handleInputChange}
                            required
                            minLength={6}
                            style={{ marginBottom: mode === 'register' ? '0.75rem' : '1.5rem' }}
                        />

                        {mode === 'register' && (
                            <>
                                {role === 'student' ? (
                                    <>
                                        <Input
                                            type="text"
                                            name="usn"
                                            placeholder="USN (e.g., 1MS21CS010)"
                                            value={formData.usn}
                                            onChange={handleInputChange}
                                            required
                                            style={{ marginBottom: '0.75rem' }}
                                        />
                                        <Input
                                            type="text"
                                            name="branch"
                                            placeholder="Branch (e.g., Computer Science)"
                                            value={formData.branch}
                                            onChange={handleInputChange}
                                            required
                                            style={{ marginBottom: '0.75rem' }}
                                        />
                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.75rem' }}>
                                            <Input
                                                type="text"
                                                name="year"
                                                placeholder="Year (e.g., 3rd)"
                                                value={formData.year}
                                                onChange={handleInputChange}
                                                required
                                            />
                                            <Input
                                                type="text"
                                                name="section"
                                                placeholder="Section (e.g., A)"
                                                value={formData.section}
                                                onChange={handleInputChange}
                                                required
                                            />
                                        </div>
                                    </>
                                ) : (
                                    <>
                                        <Input
                                            type="text"
                                            name="subjectCode"
                                            placeholder="Subject Code (e.g., CS301)"
                                            value={formData.subjectCode}
                                            onChange={handleInputChange}
                                            required
                                            style={{ marginBottom: '0.75rem' }}
                                        />
                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.75rem' }}>
                                            <Input
                                                type="text"
                                                name="year"
                                                placeholder="Year (e.g., 3rd)"
                                                value={formData.year}
                                                onChange={handleInputChange}
                                                required
                                            />
                                            <Input
                                                type="text"
                                                name="section"
                                                placeholder="Section (e.g., A)"
                                                value={formData.section}
                                                onChange={handleInputChange}
                                                required
                                            />
                                        </div>
                                    </>
                                )}
                            </>
                        )}

                        <Button
                            type="submit"
                            disabled={loading}
                            style={{ width: '100%', marginBottom: '1rem' }}
                        >
                            {loading ? 'Please wait...' : mode === 'login' ? 'Login' : 'Create Account'}
                        </Button>

                        <div style={{ textAlign: 'center', fontSize: '0.875rem' }}>
                            <span style={{ color: 'var(--text-muted)' }}>
                                {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
                            </span>
                            <button
                                type="button"
                                onClick={toggleMode}
                                style={{
                                    background: 'none',
                                    border: 'none',
                                    color: 'var(--primary)',
                                    cursor: 'pointer',
                                    textDecoration: 'underline',
                                    padding: 0,
                                    font: 'inherit'
                                }}
                            >
                                {mode === 'login' ? 'Register' : 'Login'}
                            </button>
                        </div>
                    </form>
                </Card>
            </div>
        </div>
    );
};

export default Landing;
