import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import Card from '../components/Card';
import Button from '../components/Button';
import Input from '../components/Input';
import AIAnalysisPanel from '../components/AIAnalysisPanel';
import {
    submitAssignment,
    getStudentAssignments,
    getDeadlinesForStudent,
    formatDateTime
} from '../services/firestoreService';
import { useAuth } from '../context/AuthContext';

const formatTimeRemaining = (dueIso) => {
    if (!dueIso) return '';
    const diffMs = new Date(dueIso).getTime() - Date.now();
    if (diffMs <= 0) return 'Deadline passed';
    const totalMins = Math.floor(diffMs / 60000);
    const days = Math.floor(totalMins / (60 * 24));
    const hours = Math.floor((totalMins % (60 * 24)) / 60);
    const mins = totalMins % 60;
    if (days > 0) return `${days}d ${hours}h left`;
    if (hours > 0) return `${hours}h ${mins}m left`;
    return `${mins}m left`;
};

const StudentDashboard = () => {
    const { user } = useAuth();
    const [title, setTitle] = useState('');
    const [submissionType, setSubmissionType] = useState('text'); // 'text' or 'file'
    const [content, setContent] = useState({ text: '', subjectCode: '' });
    const [file, setFile] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const [message, setMessage] = useState(null);
    const [submissions, setSubmissions] = useState([]);
    const [loadingSubmissions, setLoadingSubmissions] = useState(true);
    const [submissionsError, setSubmissionsError] = useState(null);
    const [deadlines, setDeadlines] = useState([]);
    const fileInputRef = useRef(null);

    const fetchSubmissions = useCallback(async () => {
        if (!user?.uid) {
            setLoadingSubmissions(false);
            return;
        }
        setLoadingSubmissions(true);
        setSubmissionsError(null);
        try {
            const [data, deadlineList] = await Promise.all([
                getStudentAssignments(user.uid),
                getDeadlinesForStudent(user.year, user.section)
            ]);
            setSubmissions(data);
            setDeadlines(deadlineList);
        } catch (error) {
            console.error('Failed to load submissions:', error);
            setSubmissionsError(
                error?.code === 'permission-denied'
                    ? 'Permission denied by Firestore. Please verify that your Firestore security rules are published and not expired.'
                    : `Failed to load submissions: ${error?.message || 'Unknown error'}`
            );
        } finally {
            setLoadingSubmissions(false);
        }
    }, [user?.uid, user?.year, user?.section]);

    // Load student's submission history
    useEffect(() => {
        fetchSubmissions();
    }, [fetchSubmissions]);

    const activeSubjectDeadline = useMemo(() => {
        const sub = content.subjectCode.trim().toUpperCase();
        if (!sub) return null;
        return deadlines.find((d) => d.subjectCode?.toUpperCase() === sub) || null;
    }, [content.subjectCode, deadlines]);

    const isSubjectBlocked = Boolean(
        activeSubjectDeadline?.blockLate &&
        activeSubjectDeadline?.dueAt &&
        Date.now() > new Date(activeSubjectDeadline.dueAt).getTime()
    );

    const handleFileChange = (e) => {
        if (e.target.files[0]) {
            setFile(e.target.files[0]);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!title) return;
        if (!content.subjectCode) return;
        if (submissionType === 'text' && !content.text) return;
        if (submissionType === 'file' && !file) return;

        if (isSubjectBlocked) {
            setMessage({
                type: 'error',
                text: `Uploads for ${activeSubjectDeadline.subjectCode} closed on ${formatDateTime(activeSubjectDeadline.dueAt)}.`
            });
            return;
        }

        setSubmitting(true);
        setMessage(null);
        try {
            const nowMs = Date.now();
            const deadlineAt = activeSubjectDeadline?.dueAt || null;
            const isLate = deadlineAt ? nowMs > new Date(deadlineAt).getTime() : false;

            await submitAssignment({
                studentId: user.uid,
                studentEmail: user.email,
                studentName: user.name,
                studentUsn: user.usn,
                branch: user.branch,
                year: user.year,
                section: user.section,
                subjectCode: content.subjectCode.trim().toUpperCase(), // Store as uppercase
                title,
                type: submissionType,
                content: submissionType === 'text' ? content.text : "PDF Content Placeholder",
                fileName: submissionType === 'file' ? file.name : null,
                deadlineAt,
                isLate
            });
            setMessage({ type: 'success', text: 'Assignment submitted successfully!' });
            setTitle('');
            setContent({ text: '', subjectCode: '' });
            setFile(null);
            if (fileInputRef.current) {
                fileInputRef.current.value = '';
            }

            // Refresh submissions list
            await fetchSubmissions();
        } catch (error) {
            setMessage({
                type: 'error',
                text: error?.code === 'permission-denied'
                    ? 'Permission denied by Firestore. Please verify your Firestore security rules.'
                    : 'Failed to submit assignment.'
            });
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="animate-fade-in" style={{ maxWidth: '800px', margin: '0 auto' }}>
            <header style={{ marginBottom: '1.75rem' }}>
                <h2 style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>Submit Assignment</h2>
                <p style={{ color: 'var(--text-muted)' }}>Upload your work for review.</p>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: '0.5rem' }}>
                    <strong>{user.name}</strong> ({user.usn}) • {user.branch} • Year {user.year} • Section {user.section}
                </p>
            </header>

            {/* Active Upload Deadlines for Student */}
            {deadlines.length > 0 && (
                <Card style={{ marginBottom: '1.5rem', background: 'rgba(30, 41, 59, 0.85)' }}>
                    <div style={{ fontSize: '0.9rem', fontWeight: 600, marginBottom: '0.6rem' }}>
                        Upcoming & Active Assignment Deadlines
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
                        {deadlines.map((dl) => {
                            const passed = Date.now() > new Date(dl.dueAt).getTime();
                            return (
                                <button
                                    key={dl.id}
                                    type="button"
                                    onClick={() => setContent((prev) => ({ ...prev, subjectCode: dl.subjectCode }))}
                                    style={{
                                        textAlign: 'left',
                                        padding: '0.55rem 0.85rem',
                                        borderRadius: '8px',
                                        background: passed ? 'rgba(239, 68, 68, 0.1)' : 'rgba(99, 102, 241, 0.12)',
                                        border: `1px solid ${passed ? 'rgba(239, 68, 68, 0.35)' : 'rgba(99, 102, 241, 0.35)'}`,
                                        color: 'var(--text)',
                                        fontSize: '0.8rem'
                                    }}
                                    title="Click to fill Subject Code"
                                >
                                    <div>
                                        <strong>{dl.subjectCode}</strong>
                                        {dl.title ? ` • ${dl.title}` : ''}
                                    </div>
                                    <div style={{ color: passed ? '#fca5a5' : '#a5b4fc', fontSize: '0.75rem', marginTop: '2px' }}>
                                        Due: {formatDateTime(dl.dueAt)} ({formatTimeRemaining(dl.dueAt)})
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                </Card>
            )}

            <Card>
                {message && (
                    <div style={{
                        padding: '1rem',
                        borderRadius: 'var(--radius)',
                        marginBottom: '1.5rem',
                        background: message.type === 'success' ? 'rgba(34, 197, 94, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                        color: message.type === 'success' ? 'var(--success)' : 'var(--danger)',
                        border: `1px solid ${message.type === 'success' ? 'var(--success)' : 'var(--danger)'}`
                    }}>
                        {message.text}
                    </div>
                )}

                <form onSubmit={handleSubmit}>
                    <Input
                        label="Assignment Title"
                        placeholder="e.g., History Essay - Industrial Revolution"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        required
                    />

                    <Input
                        label="Subject Code"
                        placeholder="e.g., CS301, MAT201 (auto-capitalized)"
                        value={content.subjectCode}
                        onChange={(e) => setContent({ ...content, subjectCode: e.target.value.toUpperCase() })}
                        required
                        style={{ marginBottom: activeSubjectDeadline ? '0.5rem' : '1rem' }}
                    />

                    {activeSubjectDeadline && (
                        <div
                            style={{
                                marginBottom: '1rem',
                                padding: '0.65rem 0.9rem',
                                borderRadius: '8px',
                                fontSize: '0.83rem',
                                background: isSubjectBlocked
                                    ? 'rgba(239, 68, 68, 0.12)'
                                    : Date.now() > new Date(activeSubjectDeadline.dueAt).getTime()
                                        ? 'rgba(234, 179, 8, 0.12)'
                                        : 'rgba(34, 197, 94, 0.1)',
                                border: `1px solid ${isSubjectBlocked ? 'var(--danger)' : Date.now() > new Date(activeSubjectDeadline.dueAt).getTime() ? '#eab308' : 'var(--success)'}`,
                                color: isSubjectBlocked ? '#fca5a5' : Date.now() > new Date(activeSubjectDeadline.dueAt).getTime() ? '#fde68a' : '#86efac'
                            }}
                        >
                            <strong>Deadline for {activeSubjectDeadline.subjectCode}:</strong>{' '}
                            {formatDateTime(activeSubjectDeadline.dueAt)} ({formatTimeRemaining(activeSubjectDeadline.dueAt)})
                            {isSubjectBlocked && ' — Uploads are locked for this deadline.'}
                        </div>
                    )}

                    <div style={{ marginBottom: '1.5rem' }}>
                        <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 500, color: 'var(--text-muted)' }}>
                            Submission Type
                        </label>
                        <div style={{ display: 'flex', gap: '1rem' }}>
                            <Button
                                type="button"
                                variant={submissionType === 'text' ? 'primary' : 'outline'}
                                onClick={() => setSubmissionType('text')}
                                style={{ flex: 1 }}
                            >
                                Text Entry
                            </Button>
                            <Button
                                type="button"
                                variant={submissionType === 'file' ? 'primary' : 'outline'}
                                onClick={() => setSubmissionType('file')}
                                style={{ flex: 1 }}
                            >
                                PDF Upload
                            </Button>
                        </div>
                    </div>

                    {submissionType === 'text' ? (
                        <div className="input-group" style={{ marginBottom: '1.5rem' }}>
                            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 500, color: 'var(--text-muted)' }}>
                                Content
                            </label>
                            <textarea
                                className="input-field"
                                style={{ minHeight: '200px', resize: 'vertical' }}
                                placeholder="Paste your assignment text here..."
                                value={content.text}
                                onChange={(e) => setContent({ ...content, text: e.target.value })}
                                required
                            />
                        </div>
                    ) : (
                        <div className="input-group" style={{ marginBottom: '1.5rem' }}>
                            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 500, color: 'var(--text-muted)' }}>
                                Upload PDF
                            </label>
                            <div style={{
                                border: '2px dashed var(--border)',
                                borderRadius: 'var(--radius)',
                                padding: '2rem',
                                textAlign: 'center',
                                background: 'var(--surface)'
                            }}>
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept=".pdf"
                                    onChange={handleFileChange}
                                    style={{ display: 'none' }}
                                    id="file-upload"
                                />
                                <label htmlFor="file-upload" style={{ cursor: 'pointer', display: 'block' }}>
                                    {file ? (
                                        <div style={{ color: 'var(--success)', fontWeight: 600 }}>
                                            Selected: {file.name}
                                        </div>
                                    ) : (
                                        <div style={{ color: 'var(--text-muted)' }}>
                                            Click to select a PDF file
                                        </div>
                                    )}
                                </label>
                            </div>
                        </div>
                    )}

                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                        <Button type="submit" disabled={submitting || isSubjectBlocked} style={{ minWidth: '150px' }}>
                            {submitting ? 'Submitting...' : isSubjectBlocked ? 'Deadline Passed' : 'Submit Assignment'}
                        </Button>
                    </div>
                </form>
            </Card>

            {/* Submission History Section */}
            <div style={{ marginTop: '3rem' }}>
                <h3 style={{ fontSize: '1.5rem', marginBottom: '1rem' }}>My Submissions</h3>

                {loadingSubmissions ? (
                    <Card>
                        <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '2rem' }}>
                            Loading your submissions...
                        </p>
                    </Card>
                ) : submissionsError ? (
                    <Card style={{ borderColor: 'var(--danger)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
                            <p style={{ color: 'var(--danger)', margin: 0 }}>{submissionsError}</p>
                            <Button variant="outline" onClick={fetchSubmissions}>Retry</Button>
                        </div>
                    </Card>
                ) : submissions.length === 0 ? (
                    <Card>
                        <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '2rem' }}>
                            You haven't submitted any assignments yet. Submit your first assignment above!
                        </p>
                    </Card>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        {submissions.map((submission) => (
                            <Card key={submission.id} style={{ padding: '1.5rem' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
                                    <div>
                                        <h4 style={{ fontSize: '1.125rem', marginBottom: '0.5rem' }}>
                                            {submission.title}
                                        </h4>
                                        <div style={{ display: 'flex', gap: '1rem', fontSize: '0.875rem', color: 'var(--text-muted)', flexWrap: 'wrap' }}>
                                            <span>
                                                <strong>Subject:</strong> {submission.subjectCode}
                                            </span>
                                            <span>
                                                <strong>Type:</strong> {submission.type === 'text' ? 'Text' : 'PDF'}
                                            </span>
                                            <span>
                                                <strong>Submitted:</strong> {formatDateTime(submission.submittedAt)}
                                            </span>
                                            {submission.deadlineAt && (
                                                <span style={{ color: submission.isLate ? 'var(--danger)' : 'var(--success)', fontWeight: 600 }}>
                                                    {submission.isLate ? '• Submitted Late' : '• On Time'}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                    <div style={{ textAlign: 'right' }}>
                                        {submission.grade ? (
                                            <div style={{
                                                display: 'inline-block',
                                                padding: '0.5rem 1rem',
                                                borderRadius: 'var(--radius)',
                                                background: 'rgba(34, 197, 94, 0.1)',
                                                border: '1px solid rgba(34, 197, 94, 0.3)',
                                                color: 'var(--success)',
                                                fontWeight: 600,
                                                fontSize: '1.25rem'
                                            }}>
                                                {submission.grade}
                                            </div>
                                        ) : (
                                            <div style={{
                                                display: 'inline-block',
                                                padding: '0.5rem 1rem',
                                                borderRadius: 'var(--radius)',
                                                background: 'rgba(250, 204, 21, 0.1)',
                                                border: '1px solid rgba(250, 204, 21, 0.3)',
                                                color: '#eab308',
                                                fontWeight: 600
                                            }}>
                                                Pending
                                            </div>
                                        )}
                                    </div>
                                </div>
                                {submission.feedback && (
                                    <div style={{
                                        marginTop: '1rem',
                                        padding: '1rem',
                                        background: 'var(--surface)',
                                        borderRadius: 'var(--radius)',
                                        borderLeft: '3px solid var(--primary)'
                                    }}>
                                        <strong style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                                            Teacher's Feedback:
                                        </strong>
                                        <p style={{ marginTop: '0.5rem', marginBottom: 0, whiteSpace: 'pre-line' }}>
                                            {submission.feedback}
                                        </p>
                                    </div>
                                )}
                                <AIAnalysisPanel
                                    aiScore={submission.aiScore}
                                    aiAnalysis={submission.aiAnalysis}
                                    role="student"
                                />
                            </Card>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

export default StudentDashboard;
