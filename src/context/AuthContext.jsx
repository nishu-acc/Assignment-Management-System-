import React, { createContext, useState, useContext, useEffect } from 'react';
import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signOut,
    onAuthStateChanged
} from 'firebase/auth';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import toast from 'react-hot-toast';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [initializing, setInitializing] = useState(true);

    // Listen to Firebase auth state changes
    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
            if (firebaseUser) {
                // User is signed in, fetch their profile from Firestore
                try {
                    const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
                    if (userDoc.exists()) {
                        setUser({
                            uid: firebaseUser.uid,
                            email: firebaseUser.email,
                            ...userDoc.data()
                        });
                    } else {
                        // Profile document missing (e.g. deleted from Firestore): sign out cleanly
                        console.warn('User profile not found in Firestore; signing out.');
                        await signOut(auth);
                        setUser(null);
                    }
                } catch (error) {
                    console.error('Error fetching user profile:', error);
                    toast.error(
                        error?.code === 'permission-denied'
                            ? 'Permission denied loading profile (check Firestore rules)'
                            : 'Failed to load user profile'
                    );
                    setUser(null);
                }
            } else {
                // User is signed out
                setUser(null);
            }
            setInitializing(false);
            setLoading(false);
        });

        return unsubscribe;
    }, []);

    const register = async (email, password, profileData) => {
        setLoading(true);
        try {
            // Create Firebase Authentication user
            const userCredential = await createUserWithEmailAndPassword(auth, email, password);
            const firebaseUser = userCredential.user;

            // Create user profile in Firestore
            const userProfile = {
                name: profileData.name,
                email: email,
                role: profileData.role,
                createdAt: new Date().toISOString(),
                ...profileData
            };

            await setDoc(doc(db, 'users', firebaseUser.uid), userProfile);

            // Update local user state
            setUser({
                uid: firebaseUser.uid,
                email: firebaseUser.email,
                ...userProfile
            });

            toast.success('Account created successfully!');
            return userCredential.user;
        } catch (error) {
            console.error('Registration error:', error);

            // Handle specific Firebase errors
            let errorMessage = 'Failed to create account';
            if (error.code === 'auth/email-already-in-use') {
                errorMessage = 'This email is already registered';
            } else if (error.code === 'auth/invalid-email') {
                errorMessage = 'Invalid email address';
            } else if (error.code === 'auth/weak-password') {
                errorMessage = 'Password should be at least 6 characters';
            }

            toast.error(errorMessage);
            throw error;
        } finally {
            setLoading(false);
        }
    };

    const login = async (email, password) => {
        setLoading(true);
        try {
            // Sign in with Firebase
            const userCredential = await signInWithEmailAndPassword(auth, email, password);
            const firebaseUser = userCredential.user;

            // Fetch user profile from Firestore
            const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));

            if (userDoc.exists()) {
                const userData = {
                    uid: firebaseUser.uid,
                    email: firebaseUser.email,
                    ...userDoc.data()
                };
                setUser(userData);
                toast.success(`Welcome back, ${userData.name}!`);
                return userData;
            } else {
                await signOut(auth);
                throw new Error('User profile not found in Firestore. Please register again.');
            }
        } catch (error) {
            console.error('Login error:', error);

            // Handle specific Firebase errors
            let errorMessage = 'Failed to login';
            if (error.code === 'auth/user-not-found') {
                errorMessage = 'No account found with this email';
            } else if (error.code === 'auth/wrong-password') {
                errorMessage = 'Incorrect password';
            } else if (error.code === 'auth/invalid-email') {
                errorMessage = 'Invalid email address';
            } else if (error.code === 'auth/invalid-credential') {
                errorMessage = 'Invalid email or password';
            }

            toast.error(errorMessage);
            throw error;
        } finally {
            setLoading(false);
        }
    };

    const logout = async () => {
        try {
            await signOut(auth);
            setUser(null);
            toast.success('Logged out successfully');
        } catch (error) {
            console.error('Logout error:', error);
            toast.error('Failed to logout');
            throw error;
        }
    };

    const value = {
        user,
        loading,
        initializing,
        register,
        login,
        logout
    };

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};
