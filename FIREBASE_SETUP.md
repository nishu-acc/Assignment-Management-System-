# Firebase Setup Guide

## Complete Firebase Authentication Integration

Your student-teacher assignment app now uses **real Firebase Authentication and Firestore** instead of mock localStorage! 🎉

---

## 🚀 Quick Start

### Step 1: Create Firebase Project

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Click **"Add project"**
3. Enter project name (e.g., "student-assignment-app")
4. Disable Google Analytics (optional)
5. Click **"Create project"**

### Step 2: Enable Authentication

1. In your Firebase project, click **"Authentication"** in the left sidebar
2. Click **"Get started"**
3. Under "Sign-in method" tab, click **"Email/Password"**
4. Toggle **Enable** to ON
5. Click **"Save"**

### Step 3: Create Firestore Database

1. Click **"Firestore Database"** in the left sidebar
2. Click **"Create database"**
3. Select **"Start in test mode"** (we'll add security rules later)
4. Choose a location (closest to your users)
5. Click **"Enable"**

### Step 4: Get Firebase Configuration

1. Click the ⚙️ **Settings** icon → **"Project settings"**
2. Scroll down to **"Your apps"**
3. Click the **Web icon** (</\>)
4. Register your app name (e.g., "Assignment App")
5. **Copy the configuration object**

It will look like this:
```javascript
{
  apiKey: "AIzaSyXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
  authDomain: "your-app.firebaseapp.com",
  projectId: "your-app",
  storageBucket: "your-app.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abcdef123456"
}
```

### Step 5: Configure Environment Variables

1. Copy `.env.example` to `.env` in your project root:
   ```bash
   cp .env.example .env
   ```

2. Edit `.env` and paste your Firebase credentials:
   ```env
   VITE_FIREBASE_API_KEY=AIzaSyXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX
   VITE_FIREBASE_AUTH_DOMAIN=your-app.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=your-app
   VITE_FIREBASE_STORAGE_BUCKET=your-app.appspot.com
   VITE_FIREBASE_MESSAGING_SENDER_ID=123456789
   VITE_FIREBASE_APP_ID=1:123456789:web:abcdef123456
   ```

3. **IMPORTANT:** Add `.env` to your `.gitignore` to keep credentials secret!

### Step 6: Add Firestore Security Rules

Go to **Firestore Database** → **Rules** tab and replace with:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    
    // Helper function to get user role
    function getUserRole() {
      return get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role;
    }
    
    // Users collection - users can read/write only their own profile
    match /users/{userId} {
      allow read: if request.auth != null && request.auth.uid == userId;
      allow create: if request.auth != null && request.auth.uid == userId;
      allow update: if request.auth != null && request.auth.uid == userId;
      allow delete: if false; // Nobody can delete user profiles
    }
    
    // Assignments collection
    match /assignments/{assignmentId} {
      // Students can create assignments with their own studentId
      allow create: if request.auth != null && 
                      request.resource.data.studentId == request.auth.uid;
      
      // Users can read assignments if they are:
      // 1. The student who created it, OR
      // 2. A teacher (any teacher can see all assignments)
      allow read: if request.auth != null && 
                    (resource.data.studentId == request.auth.uid ||
                     getUserRole() == 'teacher');
      
      // Only teachers can update assignments (for grading)
      allow update: if request.auth != null && 
                      getUserRole() == 'teacher';
      
      // Nobody can delete assignments
      allow delete: if false;
    }

    // Deadlines collection
    match /deadlines/{deadlineId} {
      allow read: if request.auth != null;
      allow write, delete: if request.auth != null &&
                              getUserRole() == 'teacher';
    }
  }
}
```

Click **"Publish"** to save the rules.

### Step 7: Add Firestore Indexes

For better query performance, add these composite indexes:

1. Go to **Firestore Database** → **Indexes** tab
2. Click **"Add index"**
3. Create these indexes:

**Index 1: Student Assignments**
- Collection ID: `assignments`
- Fields:
  - `studentId` (Ascending)
  - `submittedAt` (Descending)
- Query scope: Collection

**Index 2: Subject Assignments**
- Collection ID: `assignments`
- Fields:
  - `subjectCode` (Ascending)
  - `submittedAt` (Descending)
- Query scope: Collection

### Step 8: Start the App

```bash
npm run dev
```

Visit http://localhost:5173 and create your first account! 🎉

---

## 📁 Project Structure

```
src/
├── firebase.js               # Firebase configuration
├── context/
│   └── AuthContext.jsx       # Firebase Auth context
├── services/
│   └── firestoreService.js   # Firestore CRUD operations
├── components/
│   └── ProtectedRoute.jsx    # Role-based route guard
├── pages/
│   ├── Landing.jsx          # Login/Register page
│   ├── StudentDashboard.jsx # Student view
│   └── TeacherDashboard.jsx # Teacher view
└── App.jsx                  # React Router setup
```

---

## 🔐 Security Features

✅ **Email & Password Authentication** - Secure Firebase auth  
✅ **Role-Based Access Control** - Students and teachers separated  
✅ **Protected Routes** - Unauthorized access prevented  
✅ **Firestore Security Rules** - Database-level protection  
✅ **Environment Variables** - API keys kept secret  

---

## 🎓 How It Works

### Registration Flow

1. User selects role (Student/Teacher)
2. Fills registration form with details
3. Firebase creates authentication account
4. User profile saved to Firestore `/users/{uid}`
5. Auto-login and redirect to role-specific dashboard

### Login Flow

1. User enters email & password
2. Firebase authenticates user
3. User profile fetched from Firestore
4. Redirect based on role:
   - Students → `/student/dashboard`
   - Teachers → `/teacher/dashboard`

### Assignment Submission (Students)

1. Student fills assignment form
2. Data saved to Firestore `/assignments` collection
3. Includes `studentId` for filtering
4. Student sees only their submissions

### Assignment Grading (Teachers)

1. Teacher views all assignments for their subject
2. Can run AI plagiarism detection
3. Can assign grades A-F and feedback
4. Updates saved back to Firestore

---

## 🔧 Troubleshooting

### "Firebase: Error (auth/configuration-not-found)"
- Make sure `.env` file exists with correct values
- Restart the dev server after creating `.env`

### "Insufficient permissions"
- Verify Firestore security rules are published
- Check that user role is correctly set in Firestore

### "Index required" error
- Create the composite indexes mentioned in Step 7
- Firebase will show a link to create required indexes

### Toast notifications not showing
- `react-hot-toast` is installed and imported in App.jsx
- Check browser console for errors

---

## 📊 Firestore Data Structure

### Users Collection: `/users/{uid}`

```javascript
{
  name: "John Doe",
  email: "john@student.edu",
  role: "student",  // or "teacher"
  createdAt: "2025-12-07T10:30:00Z",
  
  // Student-specific fields
  usn: "1MS21CS010",
  branch: "Computer Science",
  year: "3rd",
  section: "A",
  subjectCode: "CS301",
  
  // Teacher-specific fields
  // subjectCode: "CS301"
}
```

### Assignments Collection: `/assignments/{id}`

```javascript
{
  studentId: "user_firebase_uid",
  studentEmail: "john@student.edu",
  studentName: "John Doe",
  studentUsn: "1MS21CS010",
  branch: "Computer Science",
  year: "3rd",
  section: "A",
  subjectCode: "CS301",
  title: "Data Structures Assignment",
  type: "text",  // or "file"
  content: "Assignment content...",
  fileName: null,  // or "assignment.pdf"
  submittedAt: Timestamp,
  aiScore: 15,  // percentage (0-100) or null
  grade: "A",  // A, B, C, D, F or null
  feedback: "Excellent work!"  // or empty string
}
```

---

## 🚀 Deployment

When deploying to production:

1. **Set environment variables** on your hosting platform
2. **Update Firebase domains**:
   - Go to Authentication → Settings → Authorized domains
   - Add your production domain
3. **Switch Firestore to production mode** (security rules still apply)
4. **Enable Firebase App Check** for additional security

---

## ✨ What's New

Migrated from localStorage mock authentication to:

✅ Real Firebase Authentication  
✅ Firestore database persistence  
✅ React Router v6 with protected routes  
✅ Toast notifications for better UX  
✅ Role-based access control  
✅ Secure environment configuration  

**No more demo accounts!** Users must register with real emails.

---

## 💡 Next Steps

- Add email verification for new users
- Implement password reset functionality
- Add file upload to Firebase Storage for PDF assignments
- Integrate real AI plagiarism detection API
- Add email notifications for graded assignments
- Create admin dashboard for managing users

---

## 📝 Support

For issues with:
- **Firebase**: Check [Firebase Documentation](https://firebase.google.com/docs)
- **React Router**: Check [React Router Docs](https://reactrouter.com/)
- **Code issues**: Check browser console and terminal errors

Happy coding! 🎉
