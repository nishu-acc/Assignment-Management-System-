import React, { useState } from 'react';

const NORMAL_HUMAN_BASELINE = 18;

const DEFAULT_HUMAN_BASELINES = {
    keywords: 8,
    uniformity: 25,
    repetition: 22,
    structure: 18
};

const getScoreColor = (score) => {
    if (score >= 70) return 'var(--danger)';
    if (score >= 30) return '#eab308';
    return 'var(--success)';
};

const getScoreHex = (score) => {
    if (score >= 70) return '#ef4444';
    if (score >= 30) return '#eab308';
    return '#22c55e';
};

const getScoreTier = (score) => {
    if (score >= 70) return 'High AI Likelihood';
    if (score >= 30) return 'Moderate AI Likelihood';
    return 'Low AI Likelihood';
};

const DualRadialGauge = ({ aiScore, baseline = NORMAL_HUMAN_BASELINE }) => {
    const clamped = Math.max(0, Math.min(100, Number(aiScore || 0)));
    const humanScore = 100 - clamped;
    const size = 136;
    const stroke = 11;
    const radius = (size - stroke) / 2;
    const circumference = 2 * Math.PI * radius;
    const aiDash = (clamped / 100) * circumference;
    const baselineAngle = (baseline / 100) * 360 - 90;
    const rad = (baselineAngle * Math.PI) / 180;
    const cx = size / 2;
    const cy = size / 2;
    const markerX1 = cx + (radius - 7) * Math.cos(rad);
    const markerY1 = cy + (radius - 7) * Math.sin(rad);
    const markerX2 = cx + (radius + 7) * Math.cos(rad);
    const markerY2 = cy + (radius + 7) * Math.sin(rad);
    const hex = getScoreHex(clamped);

    return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.45rem' }}>
            <div style={{ position: 'relative', width: size, height: size }}>
                <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
                    {/* Human naturalness background ring */}
                    <circle
                        cx={cx}
                        cy={cy}
                        r={radius}
                        fill="none"
                        stroke="rgba(34, 197, 94, 0.22)"
                        strokeWidth={stroke}
                    />
                    {/* AI score arc */}
                    <circle
                        cx={cx}
                        cy={cy}
                        r={radius}
                        fill="none"
                        stroke={hex}
                        strokeWidth={stroke}
                        strokeLinecap="round"
                        strokeDasharray={`${aiDash} ${circumference}`}
                        transform={`rotate(-90 ${cx} ${cy})`}
                    />
                    {/* Normal human baseline marker tick */}
                    <line
                        x1={markerX1}
                        y1={markerY1}
                        x2={markerX2}
                        y2={markerY2}
                        stroke="#22c55e"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                    />
                </svg>
                <div
                    style={{
                        position: 'absolute',
                        inset: 0,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        textAlign: 'center'
                    }}
                >
                    <span style={{ fontSize: '1.45rem', fontWeight: 800, color: hex, lineHeight: 1.1 }}>
                        {clamped}%
                    </span>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>AI Signals</span>
                    <span style={{ fontSize: '0.68rem', color: '#4ade80', marginTop: '2px' }}>
                        {humanScore}% Human
                    </span>
                </div>
            </div>
            <div style={{ fontSize: '0.72rem', color: '#4ade80', textAlign: 'center' }}>
                Green tick = Normal human ({baseline}%)
            </div>
        </div>
    );
};

const HumanVsAIRadarChart = ({ metrics = [], aiScore = 0 }) => {
    const size = 210;
    const cx = size / 2;
    const cy = size / 2;
    const maxR = 66;
    const rings = [25, 50, 75, 100];

    const axes = metrics.length === 4
        ? metrics.map((m) => ({
            label: m.label.replace(' & Phrases', '').replace('Phasing', 'Phrasing'),
            score: Math.max(4, Math.min(100, Number(m.score || 0))),
            baseline: Math.max(4, Math.min(100, Number(m.humanBaseline ?? DEFAULT_HUMAN_BASELINES[m.key] ?? 20)))
        }))
        : [
            { label: 'AI Keywords', score: aiScore, baseline: 8 },
            { label: 'Uniformity', score: aiScore, baseline: 25 },
            { label: 'Repetition', score: aiScore, baseline: 22 },
            { label: 'Formulaic', score: aiScore, baseline: 18 }
        ];

    const shortLabels = ['AI Buzzwords', 'Uniform Pacing', 'Repetition', 'Formulaic Flow'];

    const getPoint = (index, value) => {
        const angle = (-90 + index * 90) * (Math.PI / 180);
        const r = (value / 100) * maxR;
        return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
    };

    const toPointsStr = (pts) => pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
    const submissionPts = axes.map((a, i) => getPoint(i, a.score));
    const baselinePts = axes.map((a, i) => getPoint(i, a.baseline));
    const hex = getScoreHex(aiScore);

    return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Radar comparison of submission vs normal human writing">
                {/* Concentric guide diamonds/circles */}
                {rings.map((ring) => (
                    <circle
                        key={ring}
                        cx={cx}
                        cy={cy}
                        r={(ring / 100) * maxR}
                        fill="none"
                        stroke="rgba(148, 163, 184, 0.18)"
                        strokeDasharray={ring === 50 ? '3 3' : undefined}
                    />
                ))}

                {/* Axis spokes */}
                {axes.map((_, i) => {
                    const [x, y] = getPoint(i, 100);
                    return (
                        <line
                            key={i}
                            x1={cx}
                            y1={cy}
                            x2={x}
                            y2={y}
                            stroke="rgba(148, 163, 184, 0.25)"
                        />
                    );
                })}

                {/* Normal Human Writing Baseline Polygon */}
                <polygon
                    points={toPointsStr(baselinePts)}
                    fill="rgba(34, 197, 94, 0.16)"
                    stroke="#22c55e"
                    strokeWidth="2"
                    strokeDasharray="4 3"
                />

                {/* Submission Polygon */}
                <polygon
                    points={toPointsStr(submissionPts)}
                    fill={`${hex}33`}
                    stroke={hex}
                    strokeWidth="2.2"
                />

                {/* Vertex dots for Submission */}
                {submissionPts.map(([x, y], i) => (
                    <circle key={i} cx={x} cy={y} r="3.8" fill={hex} stroke="#0f172a" strokeWidth="1.5" />
                ))}

                {/* Axis labels */}
                {axes.map((axis, i) => {
                    const angle = (-90 + i * 90) * (Math.PI / 180);
                    const lx = cx + (maxR + 22) * Math.cos(angle);
                    const ly = cy + (maxR + 18) * Math.sin(angle);
                    const anchor = i === 1 ? 'start' : i === 3 ? 'end' : 'middle';
                    return (
                        <text
                            key={i}
                            x={lx}
                            y={ly + (i === 0 ? -2 : i === 2 ? 6 : 3)}
                            textAnchor={anchor}
                            fill="#cbd5e1"
                            fontSize="9.5"
                            fontWeight="600"
                        >
                            {shortLabels[i] || axis.label}
                        </text>
                    );
                })}
            </svg>
            <div style={{ display: 'flex', gap: '1rem', fontSize: '0.72rem', color: 'var(--text-muted)', flexWrap: 'wrap', justifyContent: 'center' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                    <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: hex }} />
                    This Submission
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                    <span style={{ width: '12px', height: '2px', borderTop: '2px dashed #22c55e' }} />
                    Normal Human Writing
                </span>
            </div>
        </div>
    );
};

export const TeacherAIOverviewChart = ({ assignments, activeDeadlines = [], selectedId = null, onSelectAssignment = null }) => {
    const checked = assignments.filter((a) => a.aiScore !== null && a.aiScore !== undefined);
    const graded = assignments.filter((a) => Boolean(a.grade));
    const lateCount = assignments.filter((a) => {
        if (a.isLate) return true;
        const matchedDeadline = activeDeadlines.find(
            (d) => d.subjectCode?.toUpperCase() === a.subjectCode?.toUpperCase()
        );
        if (matchedDeadline?.dueAt && a.submittedAt) {
            return new Date(a.submittedAt).getTime() > new Date(matchedDeadline.dueAt).getTime();
        }
        return false;
    }).length;
    const avgScore =
        checked.length > 0
            ? Math.round(checked.reduce((sum, a) => sum + Number(a.aiScore || 0), 0) / checked.length)
            : null;

    if (assignments.length === 0) return null;

    const maxBarHeight = 120;
    const baselineBottomPx = Math.round((NORMAL_HUMAN_BASELINE / 100) * maxBarHeight);

    return (
        <div
            className="card"
            style={{
                marginBottom: '1.5rem',
                background: 'linear-gradient(145deg, rgba(30, 41, 59, 0.92), rgba(15, 23, 42, 0.92))',
                border: '1px solid var(--border)'
            }}
        >
            <div
                style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '1rem',
                    marginBottom: '1.25rem'
                }}
            >
                <div>
                    <h3 style={{ fontSize: '1.15rem', marginBottom: '0.25rem' }}>
                        AI Score vs. Normal Human Writing Graph
                    </h3>
                    <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', margin: 0 }}>
                        Each student&apos;s AI signal score compared side-by-side against the normal human writing baseline ({NORMAL_HUMAN_BASELINE}%)
                    </p>
                </div>
                <div style={{ display: 'flex', gap: '1.25rem', flexWrap: 'wrap' }}>
                    <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Total</div>
                        <div style={{ fontSize: '1.15rem', fontWeight: 700 }}>{assignments.length}</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Late</div>
                        <div style={{ fontSize: '1.15rem', fontWeight: 700, color: lateCount > 0 ? 'var(--danger)' : 'var(--success)' }}>
                            {lateCount}
                        </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Avg vs. Normal</div>
                        <div
                            style={{
                                fontSize: '1.15rem',
                                fontWeight: 700,
                                color: avgScore !== null ? getScoreColor(avgScore) : 'var(--text-muted)'
                            }}
                        >
                            {avgScore !== null ? `${avgScore}% / ${NORMAL_HUMAN_BASELINE}%` : '—'}
                        </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Graded</div>
                        <div style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                            {graded.length}/{assignments.length}
                        </div>
                    </div>
                </div>
            </div>

            {checked.length === 0 ? (
                <div
                    style={{
                        padding: '1.25rem',
                        borderRadius: '8px',
                        background: 'rgba(15, 23, 42, 0.5)',
                        color: 'var(--text-muted)',
                        fontSize: '0.875rem',
                        textAlign: 'center'
                    }}
                >
                    Select any student from the submitted list below and click <strong>Check AI Score</strong> to plot their score against normal human writing.
                </div>
            ) : (
                <div>
                    <div style={{ overflowX: 'auto', paddingBottom: '0.25rem' }}>
                        <div
                            style={{
                                position: 'relative',
                                display: 'flex',
                                alignItems: 'flex-end',
                                gap: '1.25rem',
                                minHeight: `${maxBarHeight + 62}px`,
                                padding: '1.25rem 1rem 0.65rem',
                                background: 'rgba(15, 23, 42, 0.6)',
                                borderRadius: '10px',
                                border: '1px solid rgba(255,255,255,0.07)'
                            }}
                        >
                            {/* Horizontal Normal Human Writing Baseline Line */}
                            <div
                                style={{
                                    position: 'absolute',
                                    left: '0.5rem',
                                    right: '0.5rem',
                                    bottom: `${baselineBottomPx + 36}px`,
                                    borderTop: '2px dashed rgba(34, 197, 94, 0.75)',
                                    pointerEvents: 'none',
                                    zIndex: 1
                                }}
                            >
                                <span
                                    style={{
                                        position: 'absolute',
                                        right: '0.25rem',
                                        top: '-18px',
                                        fontSize: '0.68rem',
                                        fontWeight: 600,
                                        color: '#4ade80',
                                        background: 'rgba(15, 23, 42, 0.88)',
                                        padding: '1px 6px',
                                        borderRadius: '4px'
                                    }}
                                >
                                    Normal Human Baseline ({NORMAL_HUMAN_BASELINE}%)
                                </span>
                            </div>

                            {checked.slice(0, 12).map((item) => {
                                const score = Math.max(0, Math.min(100, Number(item.aiScore || 0)));
                                const barHeight = Math.max(8, Math.round((score / 100) * maxBarHeight));
                                const humanHeight = Math.max(8, Math.round((NORMAL_HUMAN_BASELINE / 100) * maxBarHeight));
                                const color = getScoreColor(score);
                                const isSelected = selectedId === item.id;

                                return (
                                    <button
                                        key={item.id}
                                        type="button"
                                        onClick={() => onSelectAssignment && onSelectAssignment(item.id)}
                                        title={`${item.studentName || 'Student'} — ${item.title}: ${score}% AI vs ${NORMAL_HUMAN_BASELINE}% Normal Human`}
                                        style={{
                                            flex: '1 1 78px',
                                            minWidth: '78px',
                                            maxWidth: '110px',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            alignItems: 'center',
                                            gap: '0.35rem',
                                            background: isSelected ? 'rgba(99, 102, 241, 0.12)' : 'transparent',
                                            border: isSelected ? '1px solid rgba(99, 102, 241, 0.45)' : '1px solid transparent',
                                            borderRadius: '8px',
                                            padding: '0.35rem',
                                            zIndex: 2
                                        }}
                                    >
                                        <span style={{ fontSize: '0.75rem', fontWeight: 700, color }}>
                                            {score}%
                                        </span>
                                        <div style={{ display: 'flex', alignItems: 'flex-end', gap: '5px', height: `${maxBarHeight}px` }}>
                                            {/* Student submission bar */}
                                            <div
                                                style={{
                                                    width: '20px',
                                                    height: `${barHeight}px`,
                                                    background: `linear-gradient(180deg, ${getScoreHex(score)}, ${getScoreHex(score)}aa)`,
                                                    borderRadius: '6px 6px 2px 2px',
                                                    transition: 'height 0.3s ease'
                                                }}
                                            />
                                            {/* Normal human reference bar */}
                                            <div
                                                style={{
                                                    width: '12px',
                                                    height: `${humanHeight}px`,
                                                    background: 'rgba(34, 197, 94, 0.45)',
                                                    border: '1px dashed #22c55e',
                                                    borderRadius: '4px 4px 2px 2px'
                                                }}
                                            />
                                        </div>
                                        <span
                                            style={{
                                                fontSize: '0.73rem',
                                                color: 'var(--text)',
                                                fontWeight: 500,
                                                maxWidth: '92px',
                                                overflow: 'hidden',
                                                textOverflow: 'ellipsis',
                                                whiteSpace: 'nowrap',
                                                textAlign: 'center'
                                            }}
                                        >
                                            {item.studentName || item.title}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                    <div style={{ display: 'flex', gap: '1.25rem', marginTop: '0.65rem', fontSize: '0.75rem', color: 'var(--text-muted)', flexWrap: 'wrap' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                            <span style={{ width: '10px', height: '10px', borderRadius: '2px', background: 'var(--primary)' }} />
                            Student Submission AI Score
                        </span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                            <span style={{ width: '10px', height: '10px', borderRadius: '2px', background: 'rgba(34, 197, 94, 0.45)', border: '1px dashed #22c55e' }} />
                            Normal Human Writing ({NORMAL_HUMAN_BASELINE}%)
                        </span>
                        {onSelectAssignment && (
                            <span style={{ marginLeft: 'auto' }}>Tip: Click any bar to jump to that student&apos;s review</span>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

const AIAnalysisPanel = ({ aiScore, aiAnalysis, role = 'teacher' }) => {
    const [showDetails, setShowDetails] = useState(role === 'teacher');

    if (aiScore === null || aiScore === undefined) {
        return null;
    }

    const scoreColor = getScoreColor(aiScore);

    if (!aiAnalysis) {
        return (
            <div
                style={{
                    marginTop: '1rem',
                    padding: '0.875rem 1rem',
                    borderRadius: '8px',
                    background: 'rgba(15, 23, 42, 0.55)',
                    border: '1px solid var(--border)',
                    fontSize: '0.85rem',
                    color: 'var(--text-muted)'
                }}
            >
                <strong style={{ color: scoreColor }}>
                    AI Score: {aiScore}% ({getScoreTier(aiScore)})
                </strong>
                {' — '}
                Detailed normal-writing comparison graph and keyword breakdown are not stored for this earlier check.
                {role === 'teacher' ? ' Click "Re-check AI" to generate the full comparative report.' : ''}
            </div>
        );
    }

    const {
        summary,
        normalHumanBaseline = NORMAL_HUMAN_BASELINE,
        metrics = [],
        matchedKeywords = [],
        flaggedSentences = [],
        wordCount,
        sentenceCount,
        avgSentenceLength
    } = aiAnalysis;

    const deltaFromNormal = Math.round(aiScore - normalHumanBaseline);

    return (
        <div
            style={{
                marginTop: '1rem',
                marginBottom: '1rem',
                padding: '1.15rem 1.25rem',
                borderRadius: '12px',
                background: 'linear-gradient(160deg, rgba(15, 23, 42, 0.78), rgba(30, 41, 59, 0.68))',
                border: '1px solid var(--border)'
            }}
        >
            {/* Header */}
            <div
                style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '0.75rem',
                    flexWrap: 'wrap',
                    marginBottom: '0.85rem'
                }}
            >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 700, fontSize: '0.96rem' }}>
                        AI vs. Normal Human Writing Analysis
                    </span>
                    <span
                        style={{
                            fontSize: '0.76rem',
                            fontWeight: 600,
                            padding: '0.2rem 0.6rem',
                            borderRadius: '9999px',
                            background: 'rgba(255,255,255,0.06)',
                            color: scoreColor,
                            border: `1px solid ${scoreColor}`
                        }}
                    >
                        {aiScore}% • {getScoreTier(aiScore)}
                    </span>
                    <span
                        style={{
                            fontSize: '0.75rem',
                            padding: '0.2rem 0.6rem',
                            borderRadius: '9999px',
                            background: deltaFromNormal > 15 ? 'rgba(239, 68, 68, 0.14)' : 'rgba(34, 197, 94, 0.14)',
                            color: deltaFromNormal > 15 ? '#fca5a5' : '#86efac'
                        }}
                    >
                        {deltaFromNormal > 0 ? `+${deltaFromNormal}% vs. normal human` : `${deltaFromNormal}% vs. normal human`}
                    </span>
                </div>
                <button
                    type="button"
                    onClick={() => setShowDetails((prev) => !prev)}
                    style={{
                        background: 'transparent',
                        color: 'var(--primary)',
                        fontSize: '0.82rem',
                        fontWeight: 600,
                        padding: '0.25rem 0.5rem'
                    }}
                >
                    {showDetails ? 'Hide Radar & Details ▲' : 'Show Radar, Comparison & Keywords ▼'}
                </button>
            </div>

            {/* Summary */}
            <p style={{ fontSize: '0.875rem', color: 'var(--text)', marginBottom: showDetails ? '1rem' : 0 }}>
                {summary}
            </p>

            {showDetails && (
                <div style={{ display: 'grid', gap: '1rem' }}>
                    {/* Creative Visual Duo: Dual Radial Gauge + 4-Axis Radar Chart */}
                    <div
                        style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                            gap: '1rem',
                            alignItems: 'center',
                            padding: '1rem',
                            borderRadius: '10px',
                            background: 'rgba(15, 23, 42, 0.55)',
                            border: '1px solid rgba(255,255,255,0.06)'
                        }}
                    >
                        <DualRadialGauge aiScore={aiScore} baseline={normalHumanBaseline} />
                        <HumanVsAIRadarChart metrics={metrics} aiScore={aiScore} />
                    </div>

                    {/* Paired Comparison Bar Graph: This Submission vs Normal Human Writing */}
                    {metrics.length > 0 && (
                        <div
                            style={{
                                padding: '0.95rem',
                                borderRadius: '10px',
                                background: 'rgba(30, 41, 59, 0.55)',
                                border: '1px solid rgba(255,255,255,0.06)'
                            }}
                        >
                            <div
                                style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    flexWrap: 'wrap',
                                    gap: '0.5rem',
                                    marginBottom: '0.85rem'
                                }}
                            >
                                <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                    Signal-by-Signal Comparison vs. Normal Human Writing
                                </span>
                                {wordCount > 0 && (
                                    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                                        {wordCount} words • {sentenceCount} sentences • avg {avgSentenceLength} words/sentence
                                    </span>
                                )}
                            </div>

                            <div style={{ display: 'grid', gap: '0.9rem' }}>
                                {metrics.map((metric) => {
                                    const barColor = getScoreColor(metric.score);
                                    const baseline = metric.humanBaseline ?? DEFAULT_HUMAN_BASELINES[metric.key] ?? 20;
                                    const diff = metric.score - baseline;
                                    return (
                                        <div key={metric.key}>
                                            <div
                                                style={{
                                                    display: 'flex',
                                                    justifyContent: 'space-between',
                                                    alignItems: 'center',
                                                    fontSize: '0.83rem',
                                                    marginBottom: '0.3rem',
                                                    gap: '0.5rem',
                                                    flexWrap: 'wrap'
                                                }}
                                            >
                                                <span>
                                                    <strong>{metric.label}</strong>{' '}
                                                    <span style={{ color: 'var(--text-muted)' }}>({metric.weight}% weight)</span>
                                                </span>
                                                <span style={{ fontSize: '0.78rem' }}>
                                                    <strong style={{ color: barColor }}>Submission: {metric.score}%</strong>
                                                    {' vs. '}
                                                    <strong style={{ color: '#4ade80' }}>Normal Human: {baseline}%</strong>
                                                    <span style={{ color: diff > 10 ? '#fca5a5' : 'var(--text-muted)', marginLeft: '0.4rem' }}>
                                                        ({diff > 0 ? `+${diff}%` : `${diff}%`})
                                                    </span>
                                                </span>
                                            </div>

                                            {/* Paired bars */}
                                            <div style={{ display: 'grid', gap: '4px', marginBottom: '0.3rem' }}>
                                                <div
                                                    style={{
                                                        height: '9px',
                                                        width: '100%',
                                                        background: 'rgba(255,255,255,0.07)',
                                                        borderRadius: '9999px',
                                                        overflow: 'hidden'
                                                    }}
                                                    title={`This Submission: ${metric.score}%`}
                                                >
                                                    <div
                                                        style={{
                                                            width: `${Math.max(2, Math.min(100, metric.score))}%`,
                                                            height: '100%',
                                                            background: barColor,
                                                            borderRadius: '9999px',
                                                            transition: 'width 0.35s ease'
                                                        }}
                                                    />
                                                </div>
                                                <div
                                                    style={{
                                                        height: '6px',
                                                        width: '100%',
                                                        background: 'rgba(255,255,255,0.04)',
                                                        borderRadius: '9999px',
                                                        overflow: 'hidden'
                                                    }}
                                                    title={`Normal Human Writing Baseline: ${baseline}%`}
                                                >
                                                    <div
                                                        style={{
                                                            width: `${Math.max(2, Math.min(100, baseline))}%`,
                                                            height: '100%',
                                                            background: '#22c55e',
                                                            opacity: 0.7,
                                                            borderRadius: '9999px'
                                                        }}
                                                    />
                                                </div>
                                            </div>

                                            <div style={{ fontSize: '0.77rem', color: 'var(--text-muted)' }}>
                                                {metric.detail}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {/* Detected AI Keywords & Phrases */}
                    <div>
                        <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '0.45rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                            Detected AI-Characteristic Keywords
                        </div>
                        {matchedKeywords.length > 0 ? (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                                {matchedKeywords.map((item) => (
                                    <span
                                        key={item.keyword}
                                        style={{
                                            fontSize: '0.8rem',
                                            padding: '0.25rem 0.6rem',
                                            borderRadius: '9999px',
                                            background: 'rgba(99, 102, 241, 0.15)',
                                            border: '1px solid rgba(99, 102, 241, 0.4)',
                                            color: '#c7d2fe'
                                        }}
                                    >
                                        {item.keyword} <strong>×{item.count}</strong>
                                    </span>
                                ))}
                            </div>
                        ) : (
                            <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                                No common AI-style buzzwords or transition markers detected (matches normal human writing).
                            </span>
                        )}
                    </div>

                    {/* Flagged Sentences */}
                    {flaggedSentences.length > 0 && (
                        <div>
                            <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '0.45rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                Flagged Sentences ({flaggedSentences.length})
                            </div>
                            <div style={{ display: 'grid', gap: '0.5rem' }}>
                                {flaggedSentences.map((item, idx) => (
                                    <div
                                        key={idx}
                                        style={{
                                            padding: '0.6rem 0.75rem',
                                            borderRadius: '6px',
                                            background: 'rgba(239, 68, 68, 0.08)',
                                            borderLeft: '3px solid #eab308',
                                            fontSize: '0.82rem'
                                        }}
                                    >
                                        <div style={{ color: 'var(--text)', marginBottom: '0.2rem' }}>
                                            “{item.sentence}”
                                        </div>
                                        <div style={{ color: '#eab308', fontSize: '0.76rem' }}>
                                            Basis: {item.reason}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default AIAnalysisPanel;
