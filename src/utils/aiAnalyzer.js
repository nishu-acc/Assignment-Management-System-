// High-precision stylometric & keyword analyzer for calculating exact Human vs. AI writing percentages.
// Computes 5 weighted floating-point signals rounded to 2 decimal places (AI% + Human% = 100.00%).

const AI_KEYWORD_PATTERNS = [
    { phrase: 'furthermore', weight: 2 },
    { phrase: 'moreover', weight: 2 },
    { phrase: 'additionally', weight: 1.5 },
    { phrase: 'consequently', weight: 1.5 },
    { phrase: 'subsequently', weight: 1.5 },
    { phrase: 'in conclusion', weight: 2.5 },
    { phrase: 'in summary', weight: 2 },
    { phrase: 'to summarize', weight: 2 },
    { phrase: 'it is worth noting', weight: 3 },
    { phrase: 'it is important to note', weight: 3 },
    { phrase: 'plays a crucial role', weight: 3 },
    { phrase: 'plays a pivotal role', weight: 3 },
    { phrase: 'in today\'s world', weight: 2.5 },
    { phrase: 'in today\'s digital', weight: 2.5 },
    { phrase: 'delve into', weight: 3 },
    { phrase: 'delving into', weight: 3 },
    { phrase: 'delve', weight: 2.5 },
    { phrase: 'tapestry', weight: 3 },
    { phrase: 'multifaceted', weight: 3 },
    { phrase: 'comprehensive', weight: 2 },
    { phrase: 'pivotal', weight: 2.5 },
    { phrase: 'paramount', weight: 2.5 },
    { phrase: 'holistic', weight: 2.5 },
    { phrase: 'leverage', weight: 2 },
    { phrase: 'utilize', weight: 1.5 },
    { phrase: 'utilization', weight: 1.5 },
    { phrase: 'streamline', weight: 2 },
    { phrase: 'underscore', weight: 2.5 },
    { phrase: 'underscores', weight: 2.5 },
    { phrase: 'facilitate', weight: 2 },
    { phrase: 'notably', weight: 2 },
    { phrase: 'landscape', weight: 2 },
    { phrase: 'paradigm', weight: 2.5 },
    { phrase: 'testament to', weight: 2.5 },
    { phrase: 'foster', weight: 2 },
    { phrase: 'realm of', weight: 2.5 },
    { phrase: 'on the other hand', weight: 1.5 },
    { phrase: 'as a result', weight: 1.5 },
    { phrase: 'in essence', weight: 2 },
    { phrase: 'ultimately', weight: 1.5 },
    { phrase: 'significant impact', weight: 2 },
    { phrase: 'ever-evolving', weight: 3 },
    { phrase: 'rapidly evolving', weight: 2.5 },
    { phrase: 'seamless', weight: 2 },
    { phrase: 'robust', weight: 2 }
];

const HEDGING_AND_FORMULA_PATTERNS = [
    'can be seen as',
    'is characterized by',
    'serves as a',
    'is essential for',
    'it is essential to',
    'not only',
    'but also',
    'firstly',
    'secondly',
    'thirdly',
    'lastly',
    'overall,',
    'in light of',
    'with respect to',
    'in terms of'
];

const CONTRACTION_PATTERN = /\b(?:i'm|i've|i'll|i'd|you're|you've|you'll|he's|she's|it's|we're|we've|we'll|they're|they've|don't|doesn't|didn't|can't|couldn't|won't|wouldn't|shouldn't|isn't|aren't|wasn't|weren't|hasn't|haven't|hadn't|let's|that's|there's|what's)\b/gi;
const FIRST_PERSON_PATTERN = /\b(?:i|me|my|mine|myself|we|us|our|ours)\b/gi;

const NORMAL_HUMAN_BASELINE_AI = 16.55;
const NORMAL_HUMAN_BASELINE_HUMAN = 83.45;

const round2 = (value) => Math.round(value * 100) / 100;
const clamp2 = (value, min = 0, max = 100) => round2(Math.max(min, Math.min(max, value)));

const escapeRegExp = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const countPhraseOccurrences = (lowerText, phrase) => {
    const regex = new RegExp(`\\b${escapeRegExp(phrase)}\\b`, 'gi');
    const matches = lowerText.match(regex);
    return matches ? matches.length : 0;
};

const splitSentences = (text) =>
    text
        .split(/(?<=[.!?])\s+|\n+/)
        .map((s) => s.trim())
        .filter((s) => s.length > 0);

const getWords = (text) =>
    (text.toLowerCase().match(/[a-z0-9']+/g) || []);

export const analyzeAssignmentText = (rawText, type = 'text') => {
    const text = typeof rawText === 'string' ? rawText.trim() : '';

    // Handle placeholder PDF entries where actual PDF text was not extracted client-side
    if (type === 'file' && (!text || text === 'PDF Content Placeholder')) {
        return {
            score: NORMAL_HUMAN_BASELINE_AI,
            humanScore: NORMAL_HUMAN_BASELINE_HUMAN,
            confidence: 15.0,
            normalHumanBaseline: NORMAL_HUMAN_BASELINE_AI,
            normalHumanPercent: NORMAL_HUMAN_BASELINE_HUMAN,
            isPlaceholderFile: true,
            wordCount: 0,
            sentenceCount: 0,
            avgSentenceLength: 0,
            matchedKeywords: [],
            humanMarkers: [],
            flaggedSentences: [],
            metrics: [
                {
                    key: 'keywords',
                    label: 'AI Keywords & Phrases',
                    score: 0,
                    humanBaseline: 6.5,
                    weight: 30,
                    detail: 'PDF raw text extraction is not active in client-only mode; paste text for exact keyword precision.'
                },
                {
                    key: 'uniformity',
                    label: 'Sentence Uniformity',
                    score: 24.0,
                    humanBaseline: 24.0,
                    weight: 20,
                    detail: 'Baseline estimate only (no extracted PDF sentences available).'
                },
                {
                    key: 'repetition',
                    label: 'Repetitive Phrasing',
                    score: 20.0,
                    humanBaseline: 20.0,
                    weight: 15,
                    detail: 'Baseline estimate only (no extracted PDF tokens available).'
                },
                {
                    key: 'structure',
                    label: 'Formulaic Structure',
                    score: 16.0,
                    humanBaseline: 16.0,
                    weight: 15,
                    detail: 'Baseline estimate only (PDF uploaded as file reference).'
                },
                {
                    key: 'voiceDeficit',
                    label: 'Lack of Human Voice',
                    score: 22.0,
                    humanBaseline: 22.0,
                    weight: 20,
                    detail: 'Baseline estimate only (no extracted PDF voice markers).'
                }
            ],
            summary: `Estimated baseline (${NORMAL_HUMAN_BASELINE_HUMAN.toFixed(2)}% Human / ${NORMAL_HUMAN_BASELINE_AI.toFixed(2)}% AI): This submission is a PDF file reference without extracted body text. Submit as Text Entry for full precision.`,
            analyzedAt: new Date().toISOString()
        };
    }

    const lowerText = text.toLowerCase();
    const words = getWords(text);
    const wordCount = words.length;
    const sentences = splitSentences(text);
    const sentenceCount = Math.max(sentences.length, 1);

    // 1. AI Keyword & Phrase Density (Weight: 30%) — smooth exponential saturation
    const matchedKeywords = [];
    let weightedKeywordHits = 0;
    let totalKeywordHits = 0;

    for (const { phrase, weight } of AI_KEYWORD_PATTERNS) {
        const count = countPhraseOccurrences(lowerText, phrase);
        if (count > 0) {
            matchedKeywords.push({ keyword: phrase, count });
            totalKeywordHits += count;
            weightedKeywordHits += count * weight;
        }
    }
    matchedKeywords.sort((a, b) => b.count - a.count || a.keyword.localeCompare(b.keyword));

    const effectiveWords = Math.max(wordCount, 20);
    const densityPer100Words = (weightedKeywordHits / effectiveWords) * 100;
    const keywordScore = clamp2(100 * (1 - Math.exp(-densityPer100Words / 7.5)));

    // 2. Sentence Burstiness & Uniformity (Weight: 20%)
    const sentenceLengths = sentences.map((s) => getWords(s).length).filter((n) => n > 0);
    const avgLen =
        sentenceLengths.length > 0
            ? sentenceLengths.reduce((sum, n) => sum + n, 0) / sentenceLengths.length
            : 0;
    const variance =
        sentenceLengths.length > 1
            ? sentenceLengths.reduce((sum, n) => sum + Math.pow(n - avgLen, 2), 0) / sentenceLengths.length
            : 0;
    const stdDev = Math.sqrt(variance);
    const coeffOfVariation = avgLen > 0 ? stdDev / avgLen : 0;

    // Consecutive sentence delta (humans vary adjacent sentence lengths sharply)
    let avgConsecutiveDeltaRatio = 0.35;
    if (sentenceLengths.length >= 2) {
        let deltaSum = 0;
        for (let i = 1; i < sentenceLengths.length; i++) {
            deltaSum += Math.abs(sentenceLengths[i] - sentenceLengths[i - 1]);
        }
        const avgDelta = deltaSum / (sentenceLengths.length - 1);
        avgConsecutiveDeltaRatio = avgLen > 0 ? avgDelta / avgLen : 0;
    }

    let uniformityScore = 24.0;
    if (sentenceLengths.length >= 3) {
        const cvComponent = Math.max(0, (0.62 - coeffOfVariation) / 0.62) * 65;
        const deltaComponent = Math.max(0, (0.55 - avgConsecutiveDeltaRatio) / 0.55) * 23;
        const avgRangeCenter = 19.5;
        const avgPenalty = Math.max(0, 12 - Math.abs(avgLen - avgRangeCenter) * 1.1);
        uniformityScore = clamp2(cvComponent + deltaComponent + avgPenalty);
    } else if (wordCount > 0) {
        uniformityScore = 28.5;
    }

    // 3. Lexical Diversity (Guiraud's Index) & N-gram Repetition (Weight: 15%)
    const uniqueWords = new Set(words);
    const ttr = wordCount > 0 ? uniqueWords.size / wordCount : 1;
    const guiraudIndex = wordCount > 0 ? uniqueWords.size / Math.sqrt(wordCount) : 5;

    // Bigram repetition rate
    let repeatedBigrams = 0;
    const bigramCounts = {};
    if (words.length >= 4) {
        for (let i = 0; i < words.length - 1; i++) {
            const bg = `${words[i]} ${words[i + 1]}`;
            bigramCounts[bg] = (bigramCounts[bg] || 0) + 1;
        }
        repeatedBigrams = Object.values(bigramCounts).filter((c) => c > 1).reduce((s, c) => s + (c - 1), 0);
    }
    const bigramRepRate = words.length > 1 ? repeatedBigrams / (words.length - 1) : 0;

    // Repeated sentence starters
    const starterCounts = {};
    for (const s of sentences) {
        const sWords = getWords(s);
        if (sWords.length >= 2) {
            const starter = `${sWords[0]} ${sWords[1]}`;
            starterCounts[starter] = (starterCounts[starter] || 0) + 1;
        }
    }
    const repeatedStarters = Object.values(starterCounts).filter((c) => c > 1).length;

    const expectedGuiraud = Math.min(8.5, 3.2 + Math.sqrt(wordCount) * 0.25);
    const guiraudDeficit = Math.max(0, (expectedGuiraud - guiraudIndex) / expectedGuiraud) * 65;
    const repetitionScore = clamp2(guiraudDeficit + bigramRepRate * 140 + repeatedStarters * 10.5);

    // 4. Formulaic Structure & Hedging Patterns (Weight: 15%)
    let structureHits = 0;
    const matchedStructurePhrases = [];
    for (const pattern of HEDGING_AND_FORMULA_PATTERNS) {
        const count = countPhraseOccurrences(lowerText, pattern);
        if (count > 0) {
            structureHits += count;
            matchedStructurePhrases.push(pattern);
        }
    }
    const structureDensity = (structureHits / Math.max(wordCount, 25)) * 100;
    const structureScore = clamp2(
        100 * (1 - Math.exp(-structureDensity / 4.2)) + (sentences.length >= 4 && totalKeywordHits >= 2 ? 12 : 0)
    );

    // 5. Human Voice & Authenticity Markers (Weight: 20% as voiceDeficit = 100 - humanVoiceScore)
    const contractions = text.match(CONTRACTION_PATTERN) || [];
    const firstPersonMatches = text.match(FIRST_PERSON_PATTERN) || [];
    const exclamOrQuestion = (text.match(/[!?]/g) || []).length;
    const parentheticalOrDash = (text.match(/[()]|--|—/g) || []).length;
    const specificNumbers = (text.match(/\b\d+(?:\.\d+)?\b/g) || []).length;

    // Score positive human markers (0 to 100)
    const contractionPts = Math.min(30, (contractions.length / Math.max(sentenceCount, 2)) * 42);
    const personalVoicePts = Math.min(30, (firstPersonMatches.length / Math.max(wordCount / 35, 1)) * 14);
    const rhythmPunctuationPts = Math.min(22, (exclamOrQuestion * 9 + parentheticalOrDash * 7));
    const specificityPts = Math.min(18, specificNumbers * 5.5 + (coeffOfVariation >= 0.38 ? 10 : 0));

    // If text is moderately formal (e.g. an academic essay written by a human without contractions),
    // give a neutral baseline floor when AI keywords & formulaic hits are zero.
    const formalHumanFloor = totalKeywordHits === 0 && structureHits === 0 ? 45 : 8;
    const rawHumanVoice = Math.max(
        formalHumanFloor,
        20 + contractionPts + personalVoicePts + rhythmPunctuationPts + specificityPts - totalKeywordHits * 9.5
    );
    const humanVoiceScore = clamp2(rawHumanVoice);
    const voiceDeficitScore = clamp2(100 - humanVoiceScore);

    const humanMarkers = [];
    if (contractions.length > 0) {
        humanMarkers.push(`Natural contractions (${contractions.length})`);
    }
    if (firstPersonMatches.length > 0) {
        humanMarkers.push(`Personal / first-person voice (${firstPersonMatches.length})`);
    }
    if (exclamOrQuestion > 0 || parentheticalOrDash > 0) {
        humanMarkers.push(`Expressive punctuation (${exclamOrQuestion + parentheticalOrDash})`);
    }
    if (specificNumbers > 0) {
        humanMarkers.push(`Concrete numbers / specifics (${specificNumbers})`);
    }
    if (sentenceLengths.length >= 3 && coeffOfVariation >= 0.38) {
        humanMarkers.push(`Natural sentence burstiness (CV=${coeffOfVariation.toFixed(2)})`);
    }

    // Weighted Final Precision Scores (exact 2-decimal complement summing to 100.00%)
    const rawAI =
        keywordScore * 0.30 +
        uniformityScore * 0.20 +
        repetitionScore * 0.15 +
        structureScore * 0.15 +
        voiceDeficitScore * 0.20;

    const aiScore = clamp2(rawAI);
    const humanScore = round2(100 - aiScore);

    // Statistical confidence based on word & sentence sample size
    const wordConfidence = Math.min(70, (wordCount / 160) * 70);
    const sentenceConfidence = Math.min(30, (sentenceLengths.length / 8) * 30);
    const confidence = clamp2(Math.max(18, wordConfidence + sentenceConfidence), 18, 99.5);

    // Identify Flagged Sentences with explicit reasons
    const flaggedSentences = [];
    for (const sentence of sentences) {
        const sLower = sentence.toLowerCase();
        const foundKw = AI_KEYWORD_PATTERNS
            .map((p) => p.phrase)
            .filter((phrase) => countPhraseOccurrences(sLower, phrase) > 0);
        const foundFormula = HEDGING_AND_FORMULA_PATTERNS
            .filter((phrase) => countPhraseOccurrences(sLower, phrase) > 0);

        if (foundKw.length > 0 || foundFormula.length > 0) {
            const reasons = [];
            if (foundKw.length > 0) {
                reasons.push(`AI keywords: ${foundKw.slice(0, 3).map((k) => `"${k}"`).join(', ')}`);
            }
            if (foundFormula.length > 0) {
                reasons.push(`Formulaic phrasing: ${foundFormula.slice(0, 2).map((k) => `"${k}"`).join(', ')}`);
            }
            flaggedSentences.push({
                sentence,
                reason: reasons.join(' • ')
            });
        }
    }

    const metrics = [
        {
            key: 'keywords',
            label: 'AI Keywords & Phrases',
            score: keywordScore,
            humanBaseline: 6.5,
            weight: 30,
            detail:
                totalKeywordHits > 0
                    ? `Detected ${totalKeywordHits} AI-typical hit${totalKeywordHits > 1 ? 's' : ''} (${densityPer100Words.toFixed(2)} weighted per 100 words: ${matchedKeywords.slice(0, 3).map((m) => m.keyword).join(', ')}).`
                    : `0 AI buzzwords or formal transition markers found across ${wordCount} words.`
        },
        {
            key: 'uniformity',
            label: 'Sentence Uniformity',
            score: uniformityScore,
            humanBaseline: 24.0,
            weight: 20,
            detail:
                sentenceLengths.length >= 3
                    ? `Avg ${avgLen.toFixed(2)} words/sentence, σ=${stdDev.toFixed(2)}, CV=${coeffOfVariation.toFixed(2)}, adjacent shift=${(avgConsecutiveDeltaRatio * 100).toFixed(1)}%.`
                    : `Only ${sentenceCount} sentence(s); burstiness confidence increases with 3+ sentences.`
        },
        {
            key: 'repetition',
            label: 'Repetitive Phrasing',
            score: repetitionScore,
            humanBaseline: 20.0,
            weight: 15,
            detail: `${uniqueWords.size}/${wordCount} unique words (${(ttr * 100).toFixed(1)}% TTR, Guiraud=${guiraudIndex.toFixed(2)}), ${repeatedBigrams} repeated bigram(s), ${repeatedStarters} repeated starter(s).`
        },
        {
            key: 'structure',
            label: 'Formulaic Structure',
            score: structureScore,
            humanBaseline: 16.0,
            weight: 15,
            detail:
                structureHits > 0
                    ? `Found ${structureHits} structured/hedging expression${structureHits > 1 ? 's' : ''} (${structureDensity.toFixed(2)} per 100 words: ${matchedStructurePhrases.slice(0, 3).join(', ')}).`
                    : 'No rigid listicle or repetitive hedging templates detected.'
        },
        {
            key: 'voiceDeficit',
            label: 'Lack of Human Voice',
            score: voiceDeficitScore,
            humanBaseline: 22.0,
            weight: 20,
            detail:
                humanMarkers.length > 0
                    ? `Human authenticity ${humanVoiceScore.toFixed(2)}% (${humanMarkers.join(', ')}).`
                    : `Human authenticity ${humanVoiceScore.toFixed(2)}% (no contractions, personal voice, or expressive punctuation found).`
        }
    ];

    const diffHuman = round2(humanScore - NORMAL_HUMAN_BASELINE_HUMAN);
    const comparisonNote =
        diffHuman >= -10
            ? ` (${diffHuman >= 0 ? '+' : ''}${diffHuman.toFixed(2)}% vs. normal human baseline of ${NORMAL_HUMAN_BASELINE_HUMAN.toFixed(2)}%)`
            : ` (${Math.abs(diffHuman).toFixed(2)}% below normal human writing baseline of ${NORMAL_HUMAN_BASELINE_HUMAN.toFixed(2)}%)`;

    const tier =
        aiScore >= 70 ? 'Low Human / High AI likelihood' : aiScore >= 30 ? 'Mixed / Moderate AI likelihood' : 'High Human Writing likelihood';
    const topSignals = [...metrics]
        .sort((a, b) => b.score - a.score)
        .filter((m) => m.score >= 30)
        .slice(0, 2)
        .map((m) => `${m.label.toLowerCase()} (${m.score.toFixed(2)}%)`);

    const keywordPreview =
        matchedKeywords.length > 0
            ? ` Key AI triggers: ${matchedKeywords.slice(0, 4).map((k) => `"${k.keyword}"`).join(', ')}.`
            : '';

    const summary =
        topSignals.length > 0
            ? `${tier} — ${humanScore.toFixed(2)}% Human / ${aiScore.toFixed(2)}% AI${comparisonNote}. Primary AI drivers: ${topSignals.join(' and ')}.${keywordPreview}`
            : `${tier} — ${humanScore.toFixed(2)}% Human / ${aiScore.toFixed(2)}% AI${comparisonNote}. Natural burstiness and authentic phrasing across ${wordCount} words.`;

    return {
        score: aiScore,
        humanScore,
        humanVoiceScore,
        confidence,
        normalHumanBaseline: NORMAL_HUMAN_BASELINE_AI,
        normalHumanPercent: NORMAL_HUMAN_BASELINE_HUMAN,
        isPlaceholderFile: false,
        wordCount,
        sentenceCount,
        avgSentenceLength: round2(avgLen),
        matchedKeywords: matchedKeywords.slice(0, 12),
        humanMarkers,
        flaggedSentences: flaggedSentences.slice(0, 5),
        metrics,
        summary,
        analyzedAt: new Date().toISOString()
    };
};
