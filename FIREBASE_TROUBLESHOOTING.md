# 🔧 QUICK FIX: Invalid API Key Error

## The Problem
You're getting this error: `Firebase: Error (auth/api-key-not-valid.-please-pass-a-valid-api-key.)`

This means your `.env` file is either:
1. Not being loaded by Vite
2. Contains placeholder values (YOUR_API_KEY)
3. Has incorrect Firebase credentials

---

## ✅ Solution Steps

### Step 1: Stop the Development Server

Press `Ctrl + C` in your terminal to stop the running server.

### Step 2: Verify Your .env File

Your `.env` file should look like this (with REAL values, not placeholders):

```env
VITE_FIREBASE_API_KEY=AIzaSyXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX
VITE_FIREBASE_AUTH_DOMAIN=your-project-id.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project-id.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=123456789012
VITE_FIREBASE_APP_ID=1:123456789012:web:abcd1234efgh5678
```

**Important:**
- NO quotes around values
- NO spaces around the `=` sign
- Must start with `VITE_` for Vite to load them
- File must be named exactly `.env` (not `.env.txt` or `.env.example`)

### Step 3: Get Your Real Firebase Config

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Select your project
3. Click the ⚙️ Settings icon → **Project settings**
4. Scroll to "Your apps"
5. If you don't see a web app:
   - Click **Add app** → Select Web (</>)
   - Register app (give it a name)
6. Click the **Config** radio button (not npm/CDN)
7. Copy the values from the config object

It looks like this:
```javascript
const firebaseConfig = {
  apiKey: "AIzaSyB-YOUR-REAL-API-KEY-HERE",
  authDomain: "your-app.firebaseapp.com",
  projectId: "your-app",
  storageBucket: "your-app.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abc123"
};
```

### Step 4: Update Your .env File

Copy each value from Firebase into your `.env` file:

```env
VITE_FIREBASE_API_KEY=AIzaSyB-YOUR-REAL-API-KEY-HERE
VITE_FIREBASE_AUTH_DOMAIN=your-app.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-app
VITE_FIREBASE_STORAGE_BUCKET=your-app.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=123456789
VITE_FIREBASE_APP_ID=1:123456789:web:abc123
```

Save the file.

### Step 5: Restart Development Server

```bash
npm run dev
```

**CRITICAL:** You MUST restart the server after changing `.env` file. Vite only reads environment variables on startup.

### Step 6: Clear Browser Cache (Optional but Recommended)

1. Open DevTools (F12)
2. Right-click the refresh button
3. Select "Empty Cache and Hard Reload"

OR just open in incognito/private window.

### Step 7: Try Registration Again

1. Go to http://localhost:5173
2. Click "Register"
3. Select role and fill form
4. Click "Create Account"

It should work now! ✅

---

## 🔍 How to Verify It's Fixed

Before trying to register, check the browser console (F12):

**BAD** - You'll see:
```
Firebase: Error (auth/api-key-not-valid...)
```

**GOOD** - You won't see any Firebase errors, and registration will succeed with a green toast notification.

---

## 🚨 Common Mistakes

❌ **Using .env.example instead of .env**
✅ Create a new file named `.env` (no .example)

❌ **Quotes around values**
```env
VITE_FIREBASE_API_KEY="your-key"  ❌ WRONG
VITE_FIREBASE_API_KEY=your-key    ✅ CORRECT
```

❌ **Forgot to restart server**
✅ Always restart after changing `.env`

❌ **File has wrong extension** (.env.txt)
✅ File must be exactly `.env`

❌ **Used placeholder values**
```env
VITE_FIREBASE_API_KEY=YOUR_API_KEY  ❌ WRONG
```
✅ Use actual Firebase credentials

---

## 📋 Checklist

- [ ] Created `.env` file (not .env.example)
- [ ] Copied REAL Firebase credentials (not placeholders)
- [ ] No quotes around values
- [ ] All 6 variables present and start with `VITE_`
- [ ] Stopped the dev server (Ctrl+C)
- [ ] Started the dev server (`npm run dev`)
- [ ] Cleared browser cache or used incognito
- [ ] Tried registration again

---

## 🎯 Still Not Working?

If you still get the error after following all steps:

1. **Check your Firebase project:**
   - Is Email/Password auth enabled?
   - Go to Authentication → Sign-in method
   - Email/Password should be "Enabled"

2. **Verify .env file location:**
   - Must be in project ROOT directory
   - Same level as `package.json`
   - NOT inside `src/` folder

3. **Check for typos:**
   - Variable names must match exactly
   - Must start with `VITE_` (all caps)

4. **Try hardcoding (temporary test):**
   Edit `src/firebase.js` and temporarily replace:
   ```javascript
   apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "YOUR_API_KEY",
   ```
   With your actual key:
   ```javascript
   apiKey: "AIzaSyB-your-actual-key-here",
   ```
   
   If this works, the problem is with `.env` loading.

---

Let me know if you need more help!
