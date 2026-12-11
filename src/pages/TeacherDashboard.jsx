import React, { useState, useEffect, useCallback, useMemo } from 'react';
import toast from 'react-hot-toast';
import Card from '../components/Card';
import Button from '../components/Button';
import AIAnalysisPanel, { TeacherAIOverviewChart } from '../components/AIAnalysisPanel';
import {
    getAssignmentsBySubject,
    updateAssignment,
    checkAI,
    saveDeadline,
    removeDeadline,
    getDeadlineForClass,
    formatDateTime
} from '../services/firestoreService';
import { useAuth } from '../context/AuthContext';

const formatSubmissionError = (error) => {
    if (error?.code === 'permission-denied') {
        return 'Permission denied by Firestore. Please verify that your Firestore security rules are published and not expired.';
    }
    return `Failed to load assignments: ${error?.message || 'Unknown error'}`;
};

const toDatetimeLocalValue = (isoString) => {
    if (!isoString) return '';
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return '';
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const isSubmissionLate = (assignment, classDeadline) => {
    if (typeof assignment.isLate === 'boolean') return assignment.isLate;
    const due = assignment.deadlineAt || classDeadline?.dueAt;
    if (!due || !assignment.submittedAt) return null;
    return new Date(assignment.submittedAt).getTime() > new Date(due).getTime();
};

const TeacherDashboard = () => {
    const [assignments, setAssignments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [checkingId, setCheckingId] = useState(null);
    const [feedbackDrafts, setFeedbackDrafts] = useState({});
    const [savingFeedbackId, setSavingFeedbackId] = useState(null);

    // List & selection state
    const [selectedId, setSelectedId] = useState(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [filterMode, setFilterMode] = useState('all'); // 'all' | 'ungraded' | 'late' | 'high_ai'

    // Deadline state
    const [classDeadline, setClassDeadline] = useState(null);
    const [deadlineInput, setDeadlineInput] = useState('');
    const [deadlineTitle, setDeadlineTitle] = useState('');
    const [blockLate, setBlockLate] = useState(false);
    const [savingDeadline, setSavingDeadline] = useState(false);

    const { user } = useAuth();

    const loadAssignments = useCallback(async () => {
        if (!user) {
            setLoading(false);
            return;
        }

        setLoading(true);
        setError(null);
        try {
            if (!user.subjectCode) {
                setAssignments([]);
                setError('Your teacher profile is missing a Subject Code. Please register a new teacher account.');
                return;
            }
            const [data, deadlineResult] = await Promise.all([
                getAssignmentsBySubject(user.subjectCode, user.section, user.year),
                getDeadlineForClass(user.subjectCode, user.year, user.section)
            ]);

            setAssignments(data);
            setSelectedId((prev) => (prev && data.some((a) => a.id === prev) ? prev : data[0]?.id || null));

            const drafts = {};
            data.forEach((a) => {
                drafts[a.id] = a.feedback || '';
            });
            setFeedbackDrafts(drafts);

            if (deadlineResult?.deadline) {
                setClassDeadline(deadlineResult.deadline);
                setDeadlineInput(toDatetimeLocalValue(deadlineResult.deadline.dueAt));
                setDeadlineTitle(deadlineResult.deadline.title || '');
                setBlockLate(Boolean(deadlineResult.deadline.blockLate));
            } else {
                setClassDeadline(null);
            }
        } catch (err) {
            console.error('Failed to load assignments:', err);
            setError(formatSubmissionError(err));
            toast.error('Failed to load assignments');
        } finally {
            setLoading(false);
        }
    }, [user]);

    useEffect(() => {
        loadAssignments();
    }, [loadAssignments]);

    const handleSaveDeadline = async (e) => {
        e.preventDefault();
        if (!deadlineInput) {
            toast.error('Please pick a deadline date and time');
            return;
        }
        setSavingDeadline(true);
        try {
            const isoDue = new Date(deadlineInput).toISOString();
            const saved = await saveDeadline({
                subjectCode: user.subjectCode,
                year: user.year,
                section: user.section,
                dueAt: isoDue,
                title: deadlineTitle,
                blockLate,
                teacherName: user.name,
                teacherId: user.uid
            });
            setClassDeadline(saved);
            toast.success('Assignment deadline saved!');
        } catch (err) {
            console.error('Failed to save deadline:', err);
            toast.error('Failed to save deadline');
        } finally {
            setSavingDeadline(false);
        }
    };

    const handleClearDeadline = async () => {
        setSavingDeadline(true);
        try {
            await removeDeadline(user.subjectCode, user.year, user.section);
            setClassDeadline(null);
            setDeadlineInput('');
            setDeadlineTitle('');
            setBlockLate(false);
            toast.success('Deadline cleared');
        } catch (err) {
            console.error('Failed to clear deadline:', err);
            toast.error('Failed to clear deadline');
        } finally {
            setSavingDeadline(false);
        }
    };

    const handleCheckAI = async (id, text, type) => {
        setCheckingId(id);
        try {
            const result = await checkAI(text, type);
            await updateAssignment(id, {
                aiScore: result.score,
                aiAnalysis: result.aiAnalysis
            });

            setAssignments((prev) =>
                prev.map((a) =>
                    a.id === id ? { ...a, aiScore: result.score, aiAnalysis: result.aiAnalysis } : a
                )
            );
            const humanPct = result.aiAnalysis?.humanScore ?? Math.round((100 - result.score) * 100) / 100;
            toast.success(`Analysis complete: ${humanPct.toFixed(2)}% Human / ${Number(result.score).toFixed(2)}% AI`);
        } catch (err) {
            console.error('AI Check failed:', err);
            toast.error('Failed to update AI check score');
        } finally {
            setCheckingId(null);
        }
    };

    const handleGrade = async (id, grade) => {
        try {
            await updateAssignment(id, { grade });
            setAssignments((prev) =>
                prev.map((a) => (a.id === id ? { ...a, grade } : a))
            );
            toast.success(`Grade ${grade} saved`);
        } catch (err) {
            console.error('Failed to save grade:', err);
            toast.error('Failed to save grade');
        }
    };

    const handleSaveFeedback = async (id) => {
        const feedback = (feedbackDrafts[id] || '').trim();
        setSavingFeedbackId(id);
        try {
            await updateAssignment(id, { feedback });
            setAssignments((prev) =>
                prev.map((a) => (a.id === id ? { ...a, feedback } : a))
            );
            toast.success('Feedback sent to student');
        } catch (err) {
            console.error('Failed to save feedback:', err);
            toast.error('Failed to save feedback');
        } finally {
            setSavingFeedbackId(null);
        }
    };

    const handleInsertAIBasis = (assignment) => {
        if (!assignment.aiAnalysis) return;
        const keywords = assignment.aiAnalysis.matchedKeywords?.map((k) => k.keyword).join(', ');
        const snippet = [
            assignment.aiAnalysis.summary,
            keywords ? `Detected AI-style keywords: ${keywords}.` : ''
        ]
            .filter(Boolean)
            .join(' ');

        setFeedbackDrafts((prev) => ({
            ...prev,
            [assignment.id]: prev[assignment.id]
                ? `${prev[assignment.id].trim()}\n\n${snippet}`
                : snippet
        }));
    };

    const handleViewPDF = (fileName) => {
        alert(`Opening PDF: ${fileName}\n(In a real app, this would open the file URL)`);
    };

    const filteredAssignments = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return assignments.filter((a) => {
            if (filterMode === 'ungraded' && a.grade) return false;
            if (filterMode === 'late' && !isSubmissionLate(a, classDeadline)) return false;
            if (filterMode === 'high_ai' && (a.aiScore === null || a.aiScore === undefined || a.aiScore < 70)) return false;

            if (!q) return true;
            return (
                (a.studentName || '').toLowerCase().includes(q) ||
                (a.studentUsn || '').toLowerCase().includes(q) ||
                (a.title || '').toLowerCase().includes(q)
            );
        });
    }, [assignments, searchQuery, filterMode, classDeadline]);

    const selectedAssignment = useMemo(
        () => assignments.find((a) => a.id === selectedId) || null,
        [assignments, selectedId]
    );

    if (loading) return <div style={{ textAlign: 'center', padding: '4rem' }}>Loading assignments...</div>;

    return (
        <div className="animate-fade-in">
            <header style={{ marginBottom: '1.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
                <div>
                    <h2 style={{ fontSize: '2rem', marginBottom: '0.35rem' }}>Teacher Dashboard</h2>
                    <p style={{ color: 'var(--text-muted)' }}>
                        Review and grade student submissions for <strong>{user.subjectCode || 'N/A'}</strong>
                        {user.section && user.year && (
                            <span> • Section <strong>{user.section}</strong> • Year <strong>{user.year}</strong></span>
                        )}
                    </p>
                </div>
                <Button variant="outline" onClick={loadAssignments}>Refresh List</Button>
            </header>

            {error && (
                <Card style={{ marginBottom: '1.5rem', borderColor: 'var(--danger)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
                        <p style={{ color: 'var(--danger)', margin: 0 }}>{error}</p>
                        <Button variant="outline" onClick={loadAssignments}>Retry</Button>
                    </div>
                </Card>
            )}

            {/* Assignment Deadline Control Card */}
            <Card style={{ marginBottom: '1.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
                    <div>
                        <h3 style={{ fontSize: '1.1rem', marginBottom: '0.2rem' }}>Assignment Upload Deadline</h3>
                        <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', margin: 0 }}>
                            {classDeadline?.dueAt ? (
                                <>
                                    Active deadline{classDeadline.title ? ` (${classDeadline.title})` : ''}:{' '}
                                    <strong style={{ color: new Date(classDeadline.dueAt).getTime() < Date.now() ? 'var(--danger)' : 'var(--success)' }}>
                                        {formatDateTime(classDeadline.dueAt)}
                                    </strong>
                                    {classDeadline.blockLate ? ' • Late uploads blocked' : ' • Late uploads tagged as Late'}
                                </>
                            ) : (
                                'No deadline set yet. Set a cutoff date & time for student uploads.'
                            )}
                        </p>
                    </div>
                </div>

                <form onSubmit={handleSaveDeadline} style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
                    <div style={{ flex: '1 1 180px' }}>
                        <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '0.3rem' }}>
                            Assignment Label (optional)
                        </label>
                        <input
                            type="text"
                            className="input-field"
                            placeholder="e.g., Unit 3 Lab Report"
                            value={deadlineTitle}
                            onChange={(e) => setDeadlineTitle(e.target.value)}
                            style={{ padding: '0.6rem 0.75rem', fontSize: '0.875rem' }}
                        />
                    </div>
                    <div style={{ flex: '1 1 210px' }}>
                        <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '0.3rem' }}>
                            Due Date & Time
                        </label>
                        <input
                            type="datetime-local"
                            className="input-field"
                            value={deadlineInput}
                            onChange={(e) => setDeadlineInput(e.target.value)}
                            required
                            style={{ padding: '0.6rem 0.75rem', fontSize: '0.875rem' }}
                        />
                    </div>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.83rem', color: 'var(--text-muted)', paddingBottom: '0.6rem', cursor: 'pointer' }}>
                        <input
                            type="checkbox"
                            checked={blockLate}
                            onChange={(e) => setBlockLate(e.target.checked)}
                        />
                        Block uploads after deadline
                    </label>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <Button type="submit" disabled={savingDeadline} style={{ padding: '0.6rem 1.1rem', fontSize: '0.875rem' }}>
                            {savingDeadline ? 'Saving...' : 'Save Deadline'}
                        </Button>
                        {classDeadline && (
                            <Button
                                type="button"
                                variant="outline"
                                onClick={handleClearDeadline}
                                disabled={savingDeadline}
                                style={{ padding: '0.6rem 0.9rem', fontSize: '0.875rem' }}
                            >
                                Clear
                            </Button>
                        )}
                    </div>
                </form>
            </Card>

            {!error && assignments.length === 0 ? (
                <Card>
                    <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '2rem' }}>
                        No assignments submitted yet for {user.subjectCode || 'this subject'}
                        {user.section ? ` (Section ${user.section}` : ''}
                        {user.year ? `${user.section ? ', ' : ' ('}Year ${user.year}` : ''}
                        {user.section || user.year ? ')' : ''}.
                    </p>
                </Card>
            ) : (
                <>
                    <TeacherAIOverviewChart
                        assignments={assignments}
                        activeDeadlines={classDeadline ? [classDeadline] : []}
                        selectedId={selectedId}
                        onSelectAssignment={(id) => setSelectedId(id)}
                    />

                    {/* Submitted Assignments List */}
                    <Card style={{ marginBottom: '1.5rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
                            <div>
                                <h3 style={{ fontSize: '1.15rem', marginBottom: '0.15rem' }}>
                                    Submitted Assignments List ({filteredAssignments.length})
                                </h3>
                                <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0 }}>
                                    Click any student row to inspect their submission, AI vs. normal writing graph, grading, and feedback.
                                </p>
                            </div>
                            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                                <input
                                    type="text"
                                    className="input-field"
                                    placeholder="Search student, USN, title..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    style={{ width: '210px', padding: '0.5rem 0.75rem', fontSize: '0.84rem' }}
                                />
                                {[
                                    { key: 'all', label: 'All' },
                                    { key: 'ungraded', label: 'Ungraded' },
                                    { key: 'late', label: 'Late' },
                                    { key: 'high_ai', label: 'High AI (70%+)' }
                                ].map((tab) => (
                                    <button
                                        key={tab.key}
                                        type="button"
                                        onClick={() => setFilterMode(tab.key)}
                                        style={{
                                            padding: '0.45rem 0.75rem',
                                            borderRadius: '9999px',
                                            fontSize: '0.78rem',
                                            fontWeight: 600,
                                            border: `1px solid ${filterMode === tab.key ? 'var(--primary)' : 'var(--border)'}`,
                                            background: filterMode === tab.key ? 'var(--primary)' : 'transparent',
                                            color: filterMode === tab.key ? 'white' : 'var(--text-muted)'
                                        }}
                                    >
                                        {tab.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {filteredAssignments.length === 0 ? (
                            <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '1.5rem 0', margin: 0 }}>
                                No submissions match your search or filter.
                            </p>
                        ) : (
                            <div style={{ overflowX: 'auto' }}>
                                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
                                    <thead>
                                        <tr style={{ borderBottom: '1px solid var(--border)', color: 'var(--text-muted)', textAlign: 'left' }}>
                                            <th style={{ padding: '0.7rem 0.65rem' }}>Student</th>
                                            <th style={{ padding: '0.7rem 0.65rem' }}>Assignment</th>
                                            <th style={{ padding: '0.7rem 0.65rem' }}>Submitted Date & Time</th>
                                            <th style={{ padding: '0.7rem 0.65rem' }}>Deadline Status</th>
                                            <th style={{ padding: '0.7rem 0.65rem' }}>Human / AI</th>
                                            <th style={{ padding: '0.7rem 0.65rem' }}>Grade</th>
                                            <th style={{ padding: '0.7rem 0.65rem', textAlign: 'right' }}>Action</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredAssignments.map((assignment) => {
                                            const late = isSubmissionLate(assignment, classDeadline);
                                            const isSelected = selectedId === assignment.id;
                                            return (
                                                <tr
                                                    key={assignment.id}
                                                    onClick={() => setSelectedId(assignment.id)}
                                                    style={{
                                                        borderBottom: '1px solid rgba(51, 65, 85, 0.5)',
                                                        background: isSelected ? 'rgba(99, 102, 241, 0.14)' : 'transparent',
                                                        cursor: 'pointer',
                                                        transition: 'background 0.15s'
                                                    }}
                                                >
                                                    <td style={{ padding: '0.75rem 0.65rem' }}>
                                                        <div style={{ fontWeight: 600 }}>{assignment.studentName || 'Unknown'}</div>
                                                        <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                                                            {assignment.studentUsn || 'N/A'} • Y{assignment.year}-{assignment.section}
                                                        </div>
                                                    </td>
                                                    <td style={{ padding: '0.75rem 0.65rem' }}>
                                                        <div style={{ fontWeight: 500 }}>{assignment.title}</div>
                                                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                                            {assignment.type === 'file' ? `PDF (${assignment.fileName || 'file'})` : 'Text Entry'}
                                                        </div>
                                                    </td>
                                                    <td style={{ padding: '0.75rem 0.65rem', whiteSpace: 'nowrap', color: 'var(--text)' }}>
                                                        {formatDateTime(assignment.submittedAt)}
                                                    </td>
                                                    <td style={{ padding: '0.75rem 0.65rem' }}>
                                                        {late === null ? (
                                                            <span className="badge badge-neutral" style={{ fontSize: '0.75rem' }}>No Deadline</span>
                                                        ) : late ? (
                                                            <span className="badge badge-danger" style={{ fontSize: '0.75rem' }}>Late</span>
                                                        ) : (
                                                            <span className="badge badge-success" style={{ fontSize: '0.75rem' }}>On Time</span>
                                                        )}
                                                    </td>
                                                    <td style={{ padding: '0.75rem 0.65rem' }}>
                                                        {assignment.aiScore !== null && assignment.aiScore !== undefined ? (() => {
                                                            const aiPct = Number(assignment.aiScore);
                                                            const humPct = assignment.aiAnalysis?.humanScore !== undefined
                                                                ? Number(assignment.aiAnalysis.humanScore)
                                                                : Math.round((100 - aiPct) * 100) / 100;
                                                            return (
                                                                <span
                                                                    className={`badge ${aiPct >= 70 ? 'badge-danger' : aiPct >= 30 ? 'badge-neutral' : 'badge-success'}`}
                                                                    style={{ fontSize: '0.74rem', whiteSpace: 'nowrap' }}
                                                                >
                                                                    {humPct.toFixed(2)}% Hum • {aiPct.toFixed(2)}% AI
                                                                </span>
                                                            );
                                                        })() : (
                                                            <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>Not checked</span>
                                                        )}
                                                    </td>
                                                    <td style={{ padding: '0.75rem 0.65rem' }}>
                                                        {assignment.grade ? (
                                                            <span className="badge badge-success" style={{ fontSize: '0.75rem' }}>{assignment.grade}</span>
                                                        ) : (
                                                            <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>Pending</span>
                                                        )}
                                                    </td>
                                                    <td style={{ padding: '0.75rem 0.65rem', textAlign: 'right' }}>
                                                        <Button
                                                            type="button"
                                                            variant={isSelected ? 'primary' : 'outline'}
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setSelectedId(assignment.id);
                                                            }}
                                                            style={{ padding: '0.35rem 0.75rem', fontSize: '0.78rem' }}
                                                        >
                                                            {isSelected ? 'Reviewing' : 'Review'}
                                                        </Button>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </Card>

                    {/* Detailed Review Card for Selected Assignment */}
                    {selectedAssignment && (
                        <Card key={selectedAssignment.id}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.75rem' }}>
                                <div>
                                    <h3 style={{ fontSize: '1.3rem', marginBottom: '0.25rem' }}>{selectedAssignment.title}</h3>
                                    <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                                        by <span style={{ color: 'var(--text)', fontWeight: 600 }}>{selectedAssignment.studentName}</span>
                                        <span style={{ margin: '0 0.5rem' }}>•</span>
                                        <span style={{ fontFamily: 'monospace', background: 'rgba(255,255,255,0.1)', padding: '2px 6px', borderRadius: '4px' }}>
                                            {selectedAssignment.studentUsn || 'N/A'}
                                        </span>
                                        <span style={{ margin: '0 0.5rem' }}>•</span>
                                        {selectedAssignment.branch} - Year {selectedAssignment.year} - Section {selectedAssignment.section}
                                        <span style={{ margin: '0 0.5rem' }}>•</span>
                                        Submitted: <strong style={{ color: 'var(--text)' }}>{formatDateTime(selectedAssignment.submittedAt)}</strong>
                                    </p>
                                </div>
                                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                                    {(() => {
                                        const late = isSubmissionLate(selectedAssignment, classDeadline);
                                        if (late === true) return <span className="badge badge-danger">Submitted Late</span>;
                                        if (late === false) return <span className="badge badge-success">On Time</span>;
                                        return null;
                                    })()}
                                    {selectedAssignment.grade ? (
                                        <span className="badge badge-success">Grade: {selectedAssignment.grade}</span>
                                    ) : (
                                        <span className="badge badge-neutral">Ungraded</span>
                                    )}
                                    {selectedAssignment.aiScore !== null && selectedAssignment.aiScore !== undefined && (() => {
                                        const aiPct = Number(selectedAssignment.aiScore);
                                        const humPct = selectedAssignment.aiAnalysis?.humanScore !== undefined
                                            ? Number(selectedAssignment.aiAnalysis.humanScore)
                                            : Math.round((100 - aiPct) * 100) / 100;
                                        return (
                                            <span className={`badge ${aiPct >= 30 ? 'badge-danger' : 'badge-success'}`}>
                                                Human: {humPct.toFixed(2)}% | AI: {aiPct.toFixed(2)}%
                                            </span>
                                        );
                                    })()}
                                </div>
                            </div>

                            {selectedAssignment.type === 'file' ? (
                                <div style={{
                                    background: 'rgba(0,0,0,0.2)',
                                    padding: '1.5rem',
                                    borderRadius: '8px',
                                    marginBottom: '1rem',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between'
                                }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                                        <div style={{
                                            width: '40px',
                                            height: '40px',
                                            background: 'var(--surface)',
                                            borderRadius: '8px',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            border: '1px solid var(--border)'
                                        }}>
                                            📄
                                        </div>
                                        <div>
                                            <div style={{ fontWeight: 500 }}>{selectedAssignment.fileName}</div>
                                            <div style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>PDF Document</div>
                                        </div>
                                    </div>
                                    <Button variant="outline" onClick={() => handleViewPDF(selectedAssignment.fileName)}>
                                        View PDF
                                    </Button>
                                </div>
                            ) : (
                                <div style={{ background: 'rgba(0,0,0,0.2)', padding: '1rem', borderRadius: '8px', marginBottom: '1rem', maxHeight: '180px', overflowY: 'auto', fontSize: '0.9rem', color: 'var(--text-muted)', whiteSpace: 'pre-wrap' }}>
                                    {selectedAssignment.content}
                                </div>
                            )}

                            <AIAnalysisPanel
                                aiScore={selectedAssignment.aiScore}
                                aiAnalysis={selectedAssignment.aiAnalysis}
                                role="teacher"
                            />

                            {/* Teacher Feedback Editor */}
                            <div style={{ marginTop: '1rem', marginBottom: '1rem' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                                    <label style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--text-muted)' }}>
                                        Feedback to Student
                                    </label>
                                    {selectedAssignment.aiAnalysis && (
                                        <button
                                            type="button"
                                            onClick={() => handleInsertAIBasis(selectedAssignment)}
                                            style={{
                                                background: 'transparent',
                                                color: 'var(--primary)',
                                                fontSize: '0.8rem',
                                                padding: 0,
                                                textDecoration: 'underline'
                                            }}
                                        >
                                            + Include AI basis & keywords in feedback
                                        </button>
                                    )}
                                </div>
                                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start', flexWrap: 'wrap' }}>
                                    <textarea
                                        className="input-field"
                                        rows={2}
                                        placeholder="Write feedback for the student (e.g., review notes or AI check remarks)..."
                                        value={feedbackDrafts[selectedAssignment.id] ?? selectedAssignment.feedback ?? ''}
                                        onChange={(e) => setFeedbackDrafts((prev) => ({ ...prev, [selectedAssignment.id]: e.target.value }))}
                                        style={{ flex: '1 1 260px', minHeight: '64px', resize: 'vertical', padding: '0.65rem 0.85rem', fontSize: '0.875rem' }}
                                    />
                                    <Button
                                        variant="outline"
                                        onClick={() => handleSaveFeedback(selectedAssignment.id)}
                                        disabled={savingFeedbackId === selectedAssignment.id}
                                        style={{ fontSize: '0.85rem', padding: '0.6rem 1rem' }}
                                    >
                                        {savingFeedbackId === selectedAssignment.id ? 'Saving...' : 'Save Feedback'}
                                    </Button>
                                </div>
                            </div>

                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border)', paddingTop: '1rem', flexWrap: 'wrap', gap: '1rem' }}>
                                <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                                    <Button
                                        variant="outline"
                                        onClick={() => handleCheckAI(selectedAssignment.id, selectedAssignment.content, selectedAssignment.type)}
                                        disabled={checkingId === selectedAssignment.id}
                                        style={{ fontSize: '0.875rem' }}
                                    >
                                        {checkingId === selectedAssignment.id
                                            ? 'Analyzing...'
                                            : selectedAssignment.aiScore !== null && selectedAssignment.aiScore !== undefined
                                                ? 'Re-check AI'
                                                : 'Check AI Score'}
                                    </Button>
                                </div>

                                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                                    <span style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>Assign Grade:</span>
                                    {['A', 'B', 'C', 'D', 'F'].map((grade) => (
                                        <button
                                            key={grade}
                                            onClick={() => handleGrade(selectedAssignment.id, grade)}
                                            style={{
                                                width: '32px',
                                                height: '32px',
                                                borderRadius: '50%',
                                                border: `1px solid ${selectedAssignment.grade === grade ? 'var(--primary)' : 'var(--border)'}`,
                                                background: selectedAssignment.grade === grade ? 'var(--primary)' : 'transparent',
                                                color: selectedAssignment.grade === grade ? 'white' : 'var(--text-muted)',
                                                cursor: 'pointer',
                                                transition: 'all 0.2s'
                                            }}
                                        >
                                            {grade}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </Card>
                    )}
                </>
            )}
        </div>
    );
};

export default TeacherDashboard;
