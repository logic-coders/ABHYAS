import { RbiStudyTopicGuide } from '@/lib/types/rbi';

/**
 * Self-contained English Language (19 topics) & Reasoning Ability (21 topics) Learning Repositories
 * for RBI Grade A – General (Paper I: ENG 20 Qs, REAS 50 Qs).
 */
export const RBI_ENG_GUIDES: RbiStudyTopicGuide[] = [
  {
    slug: 'eng:reading-comprehension',
    subjectCode: 'ENG',
    topic: 'Reading Comprehension',
    overview: 'Skimming thesis, tone/inference differentiation, economic/editorial passages, and contextual vocabulary.',
    conceptsAndFormulas: [
      'Read question stems first to spot specific detail vs main-idea vs inference questions.',
      'Eliminate extreme options ("always", "never", "solely", "completely") unless explicitly stated.',
      'Tone cues: analytical/measured (RBI passages) vs sarcastic/polemical vs cautiously optimistic.',
    ],
    solvedExamples: [
      {
        title: 'Inference vs Assumption',
        problem: 'Passage notes credit growth slowed after a rate hike. Valid inference?',
        steps: ['Do not invent motives not stated.', 'Pick statements logically supported by the text (e.g., tighter policy coincided with slower borrowing).'],
        answer: 'Stick strictly to text-grounded conclusions.',
      },
    ],
    shortcuts: [{ technique: 'Map paragraph 1-line summary (P1: issue, P2: data, P3: policy view).', limitation: 'Still verify exact wording for NOT/EXCEPT questions.' }],
    commonTraps: ['Bringing outside economic knowledge that contradicts the author’s passage claim.'],
    gradedExercises: [
      { level: 'easy', question: 'What is the opposite of an "alarmist" tone?', hint: 'Calm/measured.', answer: 'Sober / objective / reassuring' },
      { level: 'medium', question: 'In RC, "explicitly stated" means?', hint: 'Direct text.', answer: 'Directly written without deduction' },
      { level: 'hard', question: 'If a passage uses "however" in Para 2, what changed?', hint: 'Contrast pivot.', answer: 'Counter-argument or limitation follows' },
    ],
  },
  ...[
    ['cloze-test', 'Cloze Test', 'Grammar slot + collocation + passage polarity (positive/negative tone) check.', ['Read 2 full sentences ahead before locking a blank.', 'Match part of speech, preposition following the blank, and author tone.']],
    ['error-detection', 'Error Detection', 'Fast scan order: Subject-Verb → Tense → Pronoun → Preposition → Parallelism → Modifier.', ['Check singular/plural agreement ignoring intervening "of..." phrases.', 'Watch "neither...nor", "each/every", "one of the + plural noun + singular verb".']],
    ['sentence-improvement', 'Sentence Improvement', 'Compare original vs options for conciseness, idiomatic correctness, and active clarity.', ['Eliminate redundant pairs ("return back", "revert back", "repeat again").', 'Ensure parallel forms inside "not only... but also".']],
    ['sentence-rearrangement', 'Sentence Rearrangement', 'Identify mandatory pairs via pronoun antecedents, connectors, and chronological markers.', ['Opening sentence usually introduces the noun without "he/this/such".', 'Concluding sentence often uses "therefore/thus/consequently".']],
    ['para-jumbles', 'Para Jumbles', 'Opening theme → Explanation/Evidence → Contrast (However/Yet) → Conclusion.', ['Track acronym introduction (full name FIRST, abbreviation LATER).', 'Pair noun+pronoun links across sentences before fixing full order.']],
    ['fill-in-the-blanks', 'Fill in the Blanks', 'Dual-blank elimination using contrast words (although, despite) vs support words (moreover, hence).', ['Plug second blank first when it has narrower collocations.', 'Verify logical coherence across both blanks.']],
    ['vocabulary', 'Vocabulary', 'Latin/Greek roots (bene=good, mal=bad, cred=believe, luc=light) & RBI/economic usage.', ['Learn words in antonym/synonym clusters with example sentences.', 'Distinguish formal register (mitigate, bolster, exacerbate, prudent).']],
    ['synonyms-and-antonyms', 'Synonyms and Antonyms', 'Always read context sentence in RBI passages — secondary meanings are tested frequently.', ['Check part-of-speech match first to cut 1–2 distractors instantly.', 'Watch "NOT similar" / "OPPOSITE" direction flips.']],
    ['idioms-and-phrases', 'Idioms and Phrases', 'High-frequency business & editorial idioms used in financial journalism.', ['Example: "weather the storm" (survive hardship), "red tape" (bureaucracy), "silver lining" (hopeful aspect).', 'Avoid literal translations; derive figurative intent from context.']],
    ['phrase-replacement', 'Phrase Replacement', 'Check idiom prepositions, verb patterns (gerund vs infinitive), and tense harmony.', ['"Look forward to + V-ing", "accustomed to + V-ing", "insist on + V-ing".', 'Choose "No correction required" only after checking agreement & modifiers.']],
    ['grammar', 'Grammar', 'Parts of speech, modifiers, conjunction pairs, comparisons, and pronoun cases.', ['"Fewer" for countable nouns; "less" for uncountable quantities.', 'Comparative error: compare like with like ("Climate of Delhi is hotter than that of Shimla").']],
    ['subject-verb-agreement', 'Subject-Verb Agreement', 'Core rule: verb agrees with TRUE subject, not nearest noun in a prepositional phrase.', ['"Along with / as well as / together with" ⇒ verb matches FIRST subject.', '"Either...or / Neither...nor" ⇒ verb matches NEAREST subject.']],
    ['tenses', 'Tenses', 'Consistent timeline across main and subordinate clauses; perfect vs simple past.', ['Specific past time ("yesterday", "in 2020") requires Simple Past, NOT Present Perfect.', 'Two past actions: earlier takes Past Perfect (had + V3), later takes Simple Past.']],
    ['active-and-passive-voice', 'Active and Passive Voice', 'Object becomes subject; tense stays preserved using "be + V3".', ['Only transitive verbs form passives.', 'Keep agent ("by ...") clear and avoid awkward double passives.']],
    ['direct-and-indirect-speech', 'Direct and Indirect Speech', 'Backshift tenses when reporting verb is past; adapt pronouns, time & place adverbs.', ['"Today → that day", "tomorrow → the next day", "ago → before".', 'Universal truths do NOT backshift even after "said that".']],
    ['prepositions', 'Prepositions', 'Fixed prepositional phrases commonly tested in Error Detection & Cloze.', ['"Comply WITH", "adhere TO", "abide BY", "deprive OF", "conducive TO", "abstain FROM".', '"Between" for 2; "among" for 3+ (exceptions: reciprocal mutual treaties).']],
    ['articles', 'Articles', 'Sound-based a/an selection, definite "the" for unique/specific nouns, zero article rules.', ['Use "an" before vowel SOUNDS: an RBI officer, an hour, a university.', 'No "the" before languages, sports, or general uncountable concepts.']],
    ['conditional-sentences', 'Conditional Sentences', 'Zero (fact), First (real), Second (unreal present), Third (unreal past).', ['Type 1: If + V1, will + V1. Type 2: If + V2/were, would + V1.', 'Type 3: If + had + V3, would have + V3 (NEVER "would have" inside the if-clause!).']],
  ].map(([slug, topic, overview, concepts]) => ({
    slug: `eng:${slug}`,
    subjectCode: 'ENG' as const,
    topic: topic as string,
    overview: overview as string,
    conceptsAndFormulas: concepts as string[],
    solvedExamples: [
      {
        title: `${topic} Quick Check`,
        problem: `Apply the core rule of ${topic} in an RBI-standard error/context sentence.`,
        steps: ['Identify the grammatical trigger word or context pivot.', 'Eliminate options that violate agreement, tense, or collocation.', 'Confirm flow and clarity by re-reading the full sentence aloud mentally.'],
        answer: 'Select the option preserving both grammar accuracy and contextual meaning.',
      },
    ],
    shortcuts: [{ technique: 'Eliminate structurally broken choices first before debating subtle style.', limitation: 'Never skip reading the full sentence end-to-end.' }],
    commonTraps: [`Over-relying on how a phrase "sounds" instead of checking the explicit ${topic} rule.`],
    gradedExercises: [
      { level: 'easy' as const, question: `Spot the key rule tested most frequently in ${topic}.`, hint: 'Re-read the concept bullet 1.', answer: (concepts as string[])[0] },
      { level: 'medium' as const, question: `Apply ${topic} inside a 20-question 15-minute English section.`, hint: 'Target ~35–40 sec/Q.', answer: 'Pair elimination with rule verification.' },
      { level: 'hard' as const, question: `What distinguishes an RBI-level trap in ${topic}?`, hint: 'Subtle modifier/exception.', answer: (concepts as string[])[1] || (concepts as string[])[0] },
    ],
  })),
];

export const RBI_REAS_GUIDES: RbiStudyTopicGuide[] = [
  {
    slug: 'reas:linear-seating-arrangement',
    subjectCode: 'REAS',
    topic: 'Linear Seating Arrangement',
    overview: 'Single-row, double-row facing each other, and mixed North/South seating with exact left/right polarity.',
    conceptsAndFormulas: [
      'Facing North: Left ← | → Right. Facing South: Left → | → Right (mirrored!).',
      'Draw 2 parallel templates immediately whenever a clue yields 2 valid cases — cancel invalid branch fast.',
      'Start with definitive clues (ends, exact seats, max-gap clues), then chain relational clues.',
    ],
    diagram: 'Facing North:  [1]  [2]  [3]  [4]  [5]   (Left ← → Right)\nFacing South:  [5]  [4]  [3]  [2]  [1]   (Your Right = Their Left)',
    solvedExamples: [
      {
        title: '5-Person North Row',
        problem: 'A sits at extreme left; B is 2nd to right of A; C is immediate right of B; D is not at end.',
        steps: ['A=1 ⇒ B=3 ⇒ C=4.', 'Remaining seats: 2 & 5. D cannot be at 5 ⇒ D=2, E=5.'],
        answer: 'A — D — B — C — E',
      },
    ],
    shortcuts: [{ technique: 'Anchor on "X sits 3rd left of Y" inside small rows — kills positions immediately.', limitation: 'Verify facing direction before placing left/right.' }],
    commonTraps: ['Confusing "2nd to the right" (1 person between) with "2 people sit between".'],
    gradedExercises: [
      { level: 'easy', question: 'If 6 face North and X is 2nd from right end, seat number?', hint: 'Count from 6 inward.', answer: 'Seat 5' },
      { level: 'medium', question: 'Facing South, who is to the immediate right of Seat 3?', hint: 'South mirrors North.', answer: 'Seat 2' },
      { level: 'hard', question: '"A sits 3rd to the right of B; 2 sit between B and A" — same?', hint: 'Yes for 3rd right.', answer: 'Same spacing (gap = 2)' },
    ],
  },
  {
    slug: 'reas:circular-seating-arrangement',
    subjectCode: 'REAS',
    topic: 'Circular Seating Arrangement',
    overview: 'Inward, outward, and mixed-direction circular/rectangular tables with opposite-seat symmetry.',
    conceptsAndFormulas: [
      'Facing Center: Clockwise = Left, Counter-clockwise = Right.',
      'Facing Outward: Clockwise = Right, Counter-clockwise = Left.',
      'For even n seats, person opposite seat k is (k + n/2) mod n.',
    ],
    diagram: '        [1]\n     [8]   [2]\n   [7]   •   [3]   (Inward: CCW = Right, CW = Left)\n     [6]   [4]\n        [5]',
    solvedExamples: [
      {
        title: '8-Person Table',
        problem: 'In an 8-person inward circle, P is at 1, Q is opposite P, R is 2nd right of Q.',
        steps: ['P=1 ⇒ Q=5.', 'CCW from 5: 1st right=6, 2nd right=7 ⇒ R=7.'],
        answer: 'R is at seat 7',
      },
    ],
    shortcuts: [{ technique: 'Fix the first known person at Bottom (facing center) so "right" feels natural on paper.', limitation: 'For mixed inside/outside clues, label ↑/↓ arrow on every seat.' }],
    commonTraps: ['Mixing clockwise/counter-clockwise when a clue flips between facing center and outside.'],
    gradedExercises: [
      { level: 'easy', question: 'In 6-person circle, seat opposite seat 2?', hint: '2 + 3.', answer: 'Seat 5' },
      { level: 'medium', question: 'Facing outward at bottom seat, immediate left is?', hint: 'CCW.', answer: 'Seat to your right on paper' },
      { level: 'hard', question: 'Who sits opposite when n is odd?', hint: 'No exact opposite seat exists.', answer: 'Not defined for odd n' },
    ],
  },
  ...[
    ['floor-based-puzzles', 'Floor-based Puzzles', 'Fixed numbered vertical stacks (1=ground up to n=top) with vacant-floor & variable pairings.', ['Draw rows top-to-bottom (8 down to 1) with Case-1 / Case-2 columns.', 'Note subtle phrasing: "immediately above" (gap 0) vs "above" (any higher floor).']],
    ['box-based-puzzles', 'Box-based Puzzles', 'Relative stacking WITHOUT fixed floor numbers — anchor on largest span clue first.', ['List possible gap counts ("3 boxes between A and B" locks 5 vertical slots).', 'Keep unattached sub-blocks separately and merge only when overlap fits.']],
    ['scheduling-puzzles', 'Scheduling Puzzles', 'Day/Month/Year/Time-slot matrices noting days-in-month (28/30/31) as elimination triggers.', ['Always write month day-counts (Jan=31, Feb=28, Apr=30, Jun=30, Sep=30, Nov=30).', 'Anchor clues like "in a month having 30 days" first.']],
    ['blood-relations', 'Blood Relations', 'Generation-tree notation: (=) married, (|) parent-child, (—) sibling, (+ male / − female).', ['Never assume gender from a person’s name unless explicitly indicated.', 'Trace "pointing to a photo" backward from "my".']],
    ['direction-and-distance', 'Direction and Distance', 'Compass vector grid (N/S/E/W) + Pythagoras shortcut for shortest displacement.', ['Track net North−South and East−West totals separately.', 'Shortest distance = √(Δx² + Δy²); remember Pythagorean triples (3-4-5, 5-12-13, 8-15-17).']],
    ['syllogism', 'Syllogism', 'Venn diagram + strict "minimum overlap" rule for Definite vs Possibility conclusions.', ['"Only A are B" ⇒ All B are A, and B cannot touch anything outside A!', '"Only a few A are B" ⇒ Some A are B AND Some A are NOT B.']],
    ['inequality', 'Inequality', 'Priority hierarchy: (>, <) > (≥, ≤) > (=); opposite signs break chain (CND).', ['For "Either-Or": both false individually + same variables + cover all 3 relations (>, <, =).', 'Check direction carefully when chaining from right to left.']],
    ['coding-decoding', 'Coding-Decoding', 'Letter shifts, reverse-alphabet pairs (A↔Z, sum=27), Chinese/substitutional common-word elimination.', ['Write E-J-O-T-Y (5,10,15,20,25) to decode alphabet indices instantly.', 'In matrix/word coding, intersect common words across sentences.']],
    ['alphanumeric-series', 'Alphanumeric Series', 'Position shifts from left/right, drop-vowels/drop-numbers rules, and symbol neighborhood queries.', ['From Left + From Left = subtract positions; Left + Right = add positions.', 'Check whether "preceded by" (left) vs "followed by" (right) is required.']],
    ['alphabetical-series', 'Alphabetical Series', 'Dictionary sorting, forward/backward letter-gap pairs, and meaningful word checks.', ['Pair-count: count both forward AND backward unless specified.', 'Use numeric index 1..26 to avoid skipping letters under exam stress.']],
    ['number-series', 'Number Series', 'Three-digit / integer sequence operations: digit swaps, extremes, odd/even position updates.', ['Read "sum of digits" vs "product of digits" vs "second digit" carefully.', 'Re-verify after sorting ascending vs descending.']],
    ['order-and-ranking', 'Order and Ranking', 'Total = Left + Right − 1; minimum vs maximum overlap arrangements.', ['Max people between A and B = Total − (L_A + R_B).', 'Overlap min total = L_A + R_B − Between − 2 (valid only if Between < min(L_A, R_B) − 1).']],
    ['input-output', 'Input-Output', 'Machine step rearrangement: alphabetical/numeric sorting, single-side or double-ended shifting.', ['Jump directly to final step first to decode the rule, then trace step-by-step.', 'Check whether shifting swaps or inserts elements.']],
    ['logical-reasoning', 'Logical Reasoning', 'Identifying strong vs weak arguments, valid courses of action, and logical consistency.', ['Avoid extreme, emotional, or unworkable actions.', 'Stay inside the given premise without assuming hidden facts.']],
    ['statement-and-assumptions', 'Statement and Assumptions', 'An assumption is an unstated premise that MUST be true for the statement to hold.', ['Negation test: negate the option — if the main statement collapses, it is a valid assumption!', 'Avoid options restating the premise or introducing alien concepts.']],
    ['statement-and-conclusions', 'Statement and Conclusions', 'Only deductions guaranteed 100% by the statement qualify as valid conclusions.', ['Reject assumptions or optimistic extrapolations.', 'Watch qualifiers: "some" never implies "all".']],
    ['cause-and-effect', 'Cause and Effect', 'Check chronological order FIRST (cause must precede effect) and direct causal mechanism.', ['Distinguish independent causes vs effects of a common third cause.', 'Correlation alone does not establish causation.']],
    ['data-sufficiency', 'Data Sufficiency', 'Check Statement I alone, II alone, then I+II — require a SINGLE definite answer.', ['Be alert for 2 valid seating arrangements ⇒ NOT sufficient.', 'Avoid assuming genders or facing directions not stated.']],
    ['critical-reasoning', 'Critical Reasoning', 'Strengthen, weaken, paradox resolution, and inference questions modeled on banking/RBI mains.', ['To weaken: attack the link between premise and conclusion.', 'To strengthen: rule out alternative causes or confirm the causal bridge.']],
  ].map(([slug, topic, overview, concepts]) => ({
    slug: `reas:${slug}`,
    subjectCode: 'REAS' as const,
    topic: topic as string,
    overview: overview as string,
    conceptsAndFormulas: concepts as string[],
    solvedExamples: [
      {
        title: `${topic} Method`,
        problem: `Solve a standard RBI-level ${topic} question systematically.`,
        steps: ['Write down given constraints in clean compact symbols.', 'Process definite/high-impact constraints first, branching max 2 cases.', 'Cross-check EVERY constraint against the final answer before marking.'],
        answer: 'Zero contradictions across all clues guarantees accuracy.',
      },
    ],
    shortcuts: [{ technique: (concepts as string[])[0], limitation: 'Always double-check boundary/except wording on the final read.' }],
    commonTraps: [(concepts as string[])[1] || 'Skipping a negative constraint ("does NOT sit/like").'],
    gradedExercises: [
      { level: 'easy' as const, question: `State the primary rule for ${topic}.`, hint: 'Check Bullet 1.', answer: (concepts as string[])[0] },
      { level: 'medium' as const, question: `How do you avoid losing time on ${topic} inside 45 mins?`, hint: 'Case limit.', answer: 'Cap parallel sketches at 2; drop contradictory cases immediately.' },
      { level: 'hard' as const, question: `Which wording trap hurts most in ${topic}?`, hint: 'Check Bullet 2.', answer: (concepts as string[])[1] || (concepts as string[])[0] },
    ],
  })),
];
