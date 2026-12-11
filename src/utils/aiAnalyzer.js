// Heuristic stylometric & keyword analyzer for explaining AI detection scores.
// Produces deterministic, inspectable metrics, matched keywords, and flagged sentences.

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

const clamp = (value, min = 0, max = 100) => Math.max(min, Math.min(max, Math.round(value)));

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
            score: 18,
            normalHumanBaseline: 18,
            isPlaceholderFile: true,
            wordCount: 0,
            sentenceCount: 0,
            avgSentenceLength: 0,
            matchedKeywords: [],
            flaggedSentences: [],
            metrics: [
                {
                    key: 'keywords',
                    label: 'AI Keywords & Phrases',
                    score: 0,
                    humanBaseline: 8,
                    weight: 35,
                    detail: 'PDF raw text extraction is not active in client-only mode; paste text for full keyword inspection.'
                },
                {
                    key: 'uniformity',
                    label: 'Sentence Uniformity',
                    score: 25,
                    humanBaseline: 25,
                    weight: 25,
                    detail: 'Estimated baseline only (no extracted PDF sentences available).'
                },
                {
                    key: 'repetition',
                    label: 'Repetitive Phrasing',
                    score: 20,
                    humanBaseline: 22,
                    weight: 20,
                    detail: 'Estimated baseline only (no extracted PDF tokens available).'
                },
                {
                    key: 'structure',
                    label: 'Formulaic Structure',
                    score: 30,
                    humanBaseline: 18,
                    weight: 20,
                    detail: 'Estimated baseline only (PDF uploaded as file reference).'
                }
            ],
            summary:
                'Low baseline score (18%, matching normal human writing baseline): This submission is a PDF upload without extracted body text. For full keyword and sentence-level comparison, submit as Text Entry.',
            analyzedAt: new Date().toISOString()
        };
    }

    const lowerText = text.toLowerCase();
    const words = getWords(text);
    const wordCount = words.length;
    const sentences = splitSentences(text);
    const sentenceCount = Math.max(sentences.length, 1);

    // 1. AI Keyword & Phrase Density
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

    const densityPer100Words = wordCount > 0 ? (weightedKeywordHits / Math.max(wordCount, 25)) * 100 : 0;
    const keywordScore = clamp(densityPer100Words * 6.5);

    // 2. Sentence Length Uniformity (low burstiness -> higher AI score)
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

    let uniformityScore = 25;
    if (sentenceLengths.length >= 3) {
        // AI writing commonly clusters around CV < 0.35 and avgLen 14-24 words
        const cvComponent = clamp((0.65 - coeffOfVariation) * 145);
        const lengthBonus = avgLen >= 13 && avgLen <= 26 ? 15 : 0;
        uniformityScore = clamp(cvComponent + lengthBonus);
    } else if (wordCount > 0) {
        uniformityScore = 35;
    }

    // 3. Repetitive Phrasing & Lexical Diversity
    const uniqueWords = new Set(words);
    const ttr = wordCount > 0 ? uniqueWords.size / wordCount : 1;

    // Repeated sentence starters (first 2 words)
    const starterCounts = {};
    for (const s of sentences) {
        const sWords = getWords(s);
        if (sWords.length >= 2) {
            const starter = `${sWords[0]} ${sWords[1]}`;
            starterCounts[starter] = (starterCounts[starter] || 0) + 1;
        }
    }
    const repeatedStarters = Object.values(starterCounts).filter((c) => c > 1).length;

    // Expected TTR drops naturally with length; compare against baseline
    const expectedTtr = Math.max(0.35, 0.85 - Math.min(wordCount, 400) * 0.001);
    const ttrDeficit = Math.max(0, expectedTtr - ttr);
    const repetitionScore = clamp(ttrDeficit * 210 + repeatedStarters * 15);

    // 4. Formulaic Structure & Hedging Patterns
    let structureHits = 0;
    const matchedStructurePhrases = [];
    for (const pattern of HEDGING_AND_FORMULA_PATTERNS) {
        const count = countPhraseOccurrences(lowerText, pattern);
        if (count > 0) {
            structureHits += count;
            matchedStructurePhrases.push(pattern);
        }
    }
    const structureDensity = wordCount > 0 ? (structureHits / Math.max(wordCount, 30)) * 100 : 0;
    const structureScore = clamp(structureDensity * 14 + (sentences.length >= 4 && totalKeywordHits >= 2 ? 15 : 0));

    // Weighted Final Score
    const overallScore = clamp(
        keywordScore * 0.35 +
        uniformityScore * 0.25 +
        repetitionScore * 0.20 +
        structureScore * 0.20
    );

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
            humanBaseline: 8,
            weight: 35,
            detail:
                totalKeywordHits > 0
                    ? `Detected ${totalKeywordHits} AI-typical connector/buzzword hit${totalKeywordHits > 1 ? 's' : ''} (${matchedKeywords.slice(0, 3).map((m) => m.keyword).join(', ')}) in ${wordCount} words.`
                    : `No common AI buzzwords or formal transition markers found in ${wordCount} words.`
        },
        {
            key: 'uniformity',
            label: 'Sentence Uniformity',
            score: uniformityScore,
            humanBaseline: 25,
            weight: 25,
            detail:
                sentenceLengths.length >= 3
                    ? `Avg ${avgLen.toFixed(1)} words/sentence with variation σ=${stdDev.toFixed(1)} (${coeffOfVariation < 0.35 ? 'very uniform pacing vs. normal writing' : 'natural human variation'}).`
                    : `Too few sentences (${sentenceCount}) for full pacing variance; baseline estimate applied.`
        },
        {
            key: 'repetition',
            label: 'Repetitive Phrasing',
            score: repetitionScore,
            humanBaseline: 22,
            weight: 20,
            detail: `${uniqueWords.size} unique words out of ${wordCount} total (${Math.round(ttr * 100)}% lexical diversity)${repeatedStarters > 0 ? `, ${repeatedStarters} repeated sentence starter(s)` : ''}.`
        },
        {
            key: 'structure',
            label: 'Formulaic Structure',
            score: structureScore,
            humanBaseline: 18,
            weight: 20,
            detail:
                structureHits > 0
                    ? `Found ${structureHits} structured/hedging expression${structureHits > 1 ? 's' : ''} (${matchedStructurePhrases.slice(0, 3).join(', ')}).`
                    : 'No rigid listicle or repetitive hedging templates detected.'
        }
    ];

    const normalHumanBaseline = 18;
    const diffFromNormal = overallScore - normalHumanBaseline;
    const comparisonNote =
        diffFromNormal > 15
            ? ` (+${diffFromNormal}% above normal human writing baseline of ${normalHumanBaseline}%)`
            : ` (close to normal human writing baseline of ${normalHumanBaseline}%)`;

    const tier =
        overallScore >= 70 ? 'High AI likelihood' : overallScore >= 30 ? 'Moderate AI likelihood' : 'Low AI likelihood';
    const topSignals = [...metrics]
        .sort((a, b) => b.score - a.score)
        .filter((m) => m.score >= 30)
        .slice(0, 2)
        .map((m) => `${m.label.toLowerCase()} (${m.score}%)`);

    const keywordPreview =
        matchedKeywords.length > 0
            ? ` Key triggers: ${matchedKeywords.slice(0, 4).map((k) => `"${k.keyword}"`).join(', ')}.`
            : '';

    const summary =
        topSignals.length > 0
            ? `${tier} (${overallScore}%)${comparisonNote}: Driven mainly by ${topSignals.join(' and ')}.${keywordPreview}`
            : `${tier} (${overallScore}%)${comparisonNote}: Writing shows natural sentence variation and minimal AI-characteristic keywords across ${wordCount} words.`;

    return {
        score: overallScore,
        normalHumanBaseline,
        isPlaceholderFile: false,
        wordCount,
        sentenceCount,
        avgSentenceLength: Number(avgLen.toFixed(1)),
        matchedKeywords: matchedKeywords.slice(0, 12),
        flaggedSentences: flaggedSentences.slice(0, 5),
        metrics,
        summary,
        analyzedAt: new Date().toISOString()
    };
};
