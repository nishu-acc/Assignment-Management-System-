import {
    collection,
    addDoc,
    query,
    where,
    getDocs,
    getDoc,
    setDoc,
    deleteDoc,
    doc,
    updateDoc,
    serverTimestamp
} from 'firebase/firestore';
import { db } from '../firebase';
import { analyzeAssignmentText } from '../utils/aiAnalyzer';

/**
 * Firestore service for managing assignments
 */

const normalizeTimestamp = (ts) => ts?.toDate?.()?.toISOString() || ts || null;

const sortBySubmittedAtDesc = (items) =>
    [...items].sort((a, b) => {
        const timeA = a.submittedAt ? new Date(a.submittedAt).getTime() : 0;
        const timeB = b.submittedAt ? new Date(b.submittedAt).getTime() : 0;
        return timeB - timeA;
    });

// Submit a new assignment
export const submitAssignment = async (assignmentData) => {
    try {
        const normalizedData = {
            ...assignmentData,
            subjectCode: assignmentData.subjectCode?.trim().toUpperCase() || '',
            section: assignmentData.section?.trim() || '',
            year: assignmentData.year?.trim() || ''
        };

        const docRef = await addDoc(collection(db, 'assignments'), {
            ...normalizedData,
            submittedAt: serverTimestamp(),
            aiScore: null,
            aiAnalysis: null,
            grade: null,
            feedback: ''
        });

        return {
            id: docRef.id,
            ...normalizedData,
            submittedAt: new Date().toISOString(),
            aiScore: null,
            aiAnalysis: null,
            grade: null,
            feedback: ''
        };
    } catch (error) {
        console.error('Error submitting assignment:', error);
        throw error;
    }
};

// Get assignments for a specific student by their user ID
export const getStudentAssignments = async (userId) => {
    if (!userId) return [];
    try {
        const q = query(
            collection(db, 'assignments'),
            where('studentId', '==', userId)
        );

        const querySnapshot = await getDocs(q);
        const assignments = [];

        querySnapshot.forEach((docSnap) => {
            const data = docSnap.data();
            assignments.push({
                id: docSnap.id,
                ...data,
                submittedAt: normalizeTimestamp(data.submittedAt)
            });
        });

        return sortBySubmittedAtDesc(assignments);
    } catch (error) {
        console.error('Error fetching student assignments:', error);
        throw error;
    }
};

// Get assignments for a specific subject (for teachers)
export const getAssignmentsBySubject = async (subjectCode, section = null, year = null) => {
    const normalizedSubject = subjectCode?.trim().toUpperCase();
    if (!normalizedSubject) return [];

    try {
        // Query on a single indexed field to avoid missing composite index errors,
        // then apply section/year filtering and date sorting in memory.
        const q = query(
            collection(db, 'assignments'),
            where('subjectCode', '==', normalizedSubject)
        );

        const querySnapshot = await getDocs(q);
        const normalizedSection = section?.trim().toLowerCase() || '';
        const normalizedYear = year?.trim().toLowerCase() || '';
        const assignments = [];

        querySnapshot.forEach((docSnap) => {
            const data = docSnap.data();
            if (
                normalizedSection &&
                String(data.section || '').trim().toLowerCase() !== normalizedSection
            ) {
                return;
            }
            if (
                normalizedYear &&
                String(data.year || '').trim().toLowerCase() !== normalizedYear
            ) {
                return;
            }

            assignments.push({
                id: docSnap.id,
                ...data,
                submittedAt: normalizeTimestamp(data.submittedAt)
            });
        });

        return sortBySubmittedAtDesc(assignments);
    } catch (error) {
        console.error('Error fetching assignments:', error);
        throw error;
    }
};

// Update an assignment (for grading)
export const updateAssignment = async (assignmentId, updates) => {
    try {
        const assignmentRef = doc(db, 'assignments', assignmentId);
        await updateDoc(assignmentRef, updates);

        return {
            id: assignmentId,
            ...updates
        };
    } catch (error) {
        console.error('Error updating assignment:', error);
        throw error;
    }
};

// Analyze assignment text and produce explainable AI detection breakdown
export const checkAI = async (text, type = 'text') => {
    return new Promise((resolve) => {
        setTimeout(() => {
            const analysis = analyzeAssignmentText(text, type);
            resolve({
                score: analysis.score,
                flaggedSentences: analysis.flaggedSentences,
                aiAnalysis: analysis,
                analysisId: Math.random().toString(36).slice(2, 11)
            });
        }, 600);
    });
};

// Deadline management (Firestore 'deadlines' collection with localStorage fallback)
const LOCAL_DEADLINES_KEY = 'gradeguard_deadlines';

const buildDeadlineKey = (subjectCode, year, section) => {
    const sub = (subjectCode || '').trim().toUpperCase();
    const yr = (year || 'ALL').trim().toUpperCase();
    const sec = (section || 'ALL').trim().toUpperCase();
    return `${sub}_${yr}_${sec}`;
};

const readLocalDeadlines = () => {
    try {
        const raw = localStorage.getItem(LOCAL_DEADLINES_KEY);
        return raw ? JSON.parse(raw) : {};
    } catch {
        return {};
    }
};

const writeLocalDeadlines = (map) => {
    try {
        localStorage.setItem(LOCAL_DEADLINES_KEY, JSON.stringify(map));
    } catch {
        // Ignore storage quota issues
    }
};

export const saveDeadline = async ({
    subjectCode,
    year,
    section,
    dueAt,
    title = '',
    blockLate = false,
    teacherName = '',
    teacherId = ''
}) => {
    const key = buildDeadlineKey(subjectCode, year, section);
    const payload = {
        id: key,
        subjectCode: (subjectCode || '').trim().toUpperCase(),
        year: (year || '').trim(),
        section: (section || '').trim(),
        dueAt,
        title: title.trim(),
        blockLate: Boolean(blockLate),
        teacherName,
        teacherId,
        updatedAt: new Date().toISOString()
    };

    // Always cache locally so UI updates immediately
    const localMap = readLocalDeadlines();
    localMap[key] = payload;
    writeLocalDeadlines(localMap);

    try {
        await setDoc(doc(db, 'deadlines', key), payload);
        return { ...payload, storageMode: 'firestore', needsRulesUpdate: false };
    } catch (error) {
        if (error?.code === 'permission-denied') {
            return { ...payload, storageMode: 'local', needsRulesUpdate: true };
        }
        throw error;
    }
};

export const removeDeadline = async (subjectCode, year, section) => {
    const key = buildDeadlineKey(subjectCode, year, section);
    const localMap = readLocalDeadlines();
    delete localMap[key];
    writeLocalDeadlines(localMap);

    try {
        await deleteDoc(doc(db, 'deadlines', key));
        return { deleted: true, storageMode: 'firestore' };
    } catch (error) {
        if (error?.code === 'permission-denied') {
            return { deleted: true, storageMode: 'local', needsRulesUpdate: true };
        }
        throw error;
    }
};

export const getDeadlineForClass = async (subjectCode, year, section) => {
    if (!subjectCode) return { deadline: null, needsRulesUpdate: false };
    const key = buildDeadlineKey(subjectCode, year, section);
    const localMap = readLocalDeadlines();

    try {
        const snap = await getDoc(doc(db, 'deadlines', key));
        if (snap.exists()) {
            const data = { id: snap.id, ...snap.data() };
            localMap[key] = data;
            writeLocalDeadlines(localMap);
            return { deadline: data, needsRulesUpdate: false };
        }
        return { deadline: localMap[key] || null, needsRulesUpdate: false };
    } catch (error) {
        if (error?.code === 'permission-denied') {
            return { deadline: localMap[key] || null, needsRulesUpdate: true };
        }
        throw error;
    }
};

export const getDeadlinesForStudent = async (year, section) => {
    const localMap = readLocalDeadlines();
    const normYear = (year || '').trim().toLowerCase();
    const normSec = (section || '').trim().toLowerCase();

    const matchesStudent = (d) => {
        if (!d || !d.dueAt) return false;
        const dYear = (d.year || '').trim().toLowerCase();
        const dSec = (d.section || '').trim().toLowerCase();
        if (dYear && normYear && dYear !== normYear) return false;
        if (dSec && normSec && dSec !== normSec) return false;
        return true;
    };

    try {
        const snapshot = await getDocs(collection(db, 'deadlines'));
        const list = [];
        snapshot.forEach((docSnap) => {
            const data = { id: docSnap.id, ...docSnap.data() };
            if (matchesStudent(data)) {
                list.push(data);
            }
        });
        return list.sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime());
    } catch (error) {
        if (error?.code === 'permission-denied') {
            return Object.values(localMap)
                .filter(matchesStudent)
                .sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime());
        }
        console.error('Error fetching student deadlines:', error);
        return [];
    }
};

export const formatDateTime = (value) => {
    if (!value) return 'Just now';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'Just now';
    return date.toLocaleString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
};
