import { SebiEnglishDomain } from '@/lib/types/sebi';

export interface SebiEssayBrief {
  id: string;
  domain: SebiEnglishDomain;
  title: string;
  promptText: string;
  verifiedDate?: string;
  introNote: string;
  backgroundContext: string;
  keyFacts: string[];
  argumentsFor: string[];
  challengesAndRisks: string[];
  criticalAnalysis: string;
  examples: string[];
  solutions: string[];
  suggestedStructure: string;
}

export interface SebiPrecisPassage {
  id: string;
  title: string;
  topicArea: string;
  passageText: string;
  originalWordCount: number;
  targetMinWords: number;
  targetMaxWords: number;
  modelTitle: string;
  modelPrecis: string;
}

export interface SebiCompPassage {
  id: string;
  title: string;
  topicArea: string;
  passageText: string;
  mcqs: { question: string; options: string[]; correctAnswer: string; explanation: string }[];
  descriptiveQuestions: { question: string; skillTag: string; marks: number; modelPoint: string }[];
}

export const SEBI_ESSAY_FUNDAMENTALS = [
  'Decode directive words accurately (Discuss, Analyse, Critically Evaluate, Examine).',
  'Anchor your essay around ONE clear central thesis before typing.',
  'Brainstorm dimensions across Regulation, Markets, Investors, Technology, Economy & Governance.',
  'Keep Introductions tight (40–55 words): context hook + relevance + thesis.',
  'Build coherent body paragraphs (1 idea per paragraph: Claim → Evidence → Reasoning).',
  'Write balanced Conclusions (40–55 words): synthesis + forward-looking policy vision (no new facts).',
  'Maintain formal, objective regulatory prose — avoid slang, exclamation marks, or personal rants.',
  'Eliminate repetition ("very important", "nowadays", restating the prompt verbatim).',
  'Use clean transitions (Consequently, Conversely, Nevertheless, Complementing this).',
  'Respect exam time (20–22 mins for Essay inside the 60-min Paper 1 window).',
];

export const SEBI_ESSAY_FRAMEWORK = {
  steps: [
    '1. Introduction & Context — Frame the core issue and state your balanced thesis.',
    '2. Background & Current Situation — Ground it in India’s capital market / macro landscape.',
    '3. Main Arguments & Supporting Evidence — Present 2–3 core benefits/drivers with concrete mechanisms.',
    '4. Challenges & Implications — Highlight structural, operational, or investor-protection risks.',
    '5. Critical Analysis — Weigh trade-offs (e.g., innovation vs stability, speed vs safeguards).',
    '6. Possible Solutions & Recommendations — Map each challenge to a realistic regulatory/policy lever.',
    '7. Conclusion & Forward-Looking Perspective — Synthesize cleanly without repeating intro sentences.',
  ],
  adaptationRule: 'For short 250–300 word essays or single-sided policy prompts, combine Steps 2–3 and Steps 4–5 into tighter paragraphs so depth stays sharp without bloat.',
};

export const SEBI_GUIDED_EXERCISES = [
  { key: 'intro', title: 'Write an Introduction', instruction: 'Draft ONLY a crisp 45–60 word introduction establishing context, relevance, and thesis.', minWords: 35, maxWords: 75, maxMarks: 10 },
  { key: 'fix_intro', title: 'Improve a Weak Introduction', instruction: 'Weak draft: "Nowadays technology is very important in markets. Many people trade online. It has good and bad points." Rewrite this into an officer-grade analytical intro.', minWords: 40, maxWords: 80, maxMarks: 10 },
  { key: 'body', title: 'Develop One Body Paragraph', instruction: 'Write a structured 90–120 word body paragraph following Point → Evidence → Analysis → Link.', minWords: 75, maxWords: 140, maxMarks: 10 },
  { key: 'pros_cons', title: 'Arguments For & Against', instruction: 'Write two balanced mini-paragraphs presenting the strongest case FOR and AGAINST the statement.', minWords: 110, maxWords: 180, maxMarks: 15 },
  { key: 'conclusion', title: 'Write a Balanced Conclusion', instruction: 'Draft ONLY a 45–60 word conclusion synthesizing key trade-offs and forward policy vision.', minWords: 35, maxWords: 75, maxMarks: 10 },
  { key: 'short_essay', title: 'Complete Short Essay', instruction: 'Write a focused 200–250 word essay applying the 7-step framework.', minWords: 180, maxWords: 270, maxMarks: 20 },
  { key: 'full_essay', title: 'Full-Length Timed Essay (30M)', instruction: 'Write a complete 300–400 word analytical essay under timed exam conditions.', minWords: 260, maxWords: 450, maxMarks: 30 },
];

export const SEBI_PRECIS_GUIDE = [
  'Read the passage twice to separate central thesis from examples, statistics, and anecdotes.',
  'Identify key logical connectors (however, therefore, despite) preserving the author’s intent.',
  'Keep ONLY essential arguments — drop illustrations, decorative adjectives, and repetitions.',
  'Paraphrase strictly in your own words (avoid copy-pasting entire sentences).',
  'Always write in THIRD PERSON indirect voice (never "I think" or personal opinions!).',
  'Maintain logical flow matching the passage’s narrative arc.',
  'Draft a concise, faithful, non-sensational Title capturing the core theme (4–7 words).',
  'Hit ~ONE-THIRD (1/3rd) of original passage word count (±10% band is ideal).',
  'Re-count final words strictly and fix spelling/grammar before submitting.',
];

export const SEBI_COMP_GUIDE = [
  'Main Idea Identification: distinguish the overarching thesis from supporting sub-points.',
  'Inference-Based Questions: draw strictly text-grounded logical deductions — never invent outside claims.',
  'Author’s Intention & Tone: evaluate word choice (measured/analytical vs cautious vs critical).',
  'Vocabulary in Context: verify secondary contextual meanings by substituting back into the sentence.',
  'Conclusion & Implication: project logical consequences strictly warranted by the passage.',
  'Fact vs Opinion: facts are verifiable claims/figures; opinions contain value judgments or normative "should".',
  'Critical Interpretation: assess assumptions, counter-arguments, and strengths of the author’s reasoning.',
];

/**
 * 17 SEBI & Financial-Market Essay Domains — rich structured briefs (dated where current-affairs-dependent!).
 */
export const SEBI_ESSAY_BRIEFS: SebiEssayBrief[] = [
  {
    id: 'sebi-reg-1',
    domain: 'SEBI and Capital Market Regulation',
    title: 'Investor Protection in Retail Derivatives & Algorithmic Markets',
    promptText: 'As retail participation surges in India’s capital markets, discuss how regulatory safeguards must evolve without stifling market liquidity and innovation.',
    verifiedDate: '2026-12-27',
    introNote: 'India’s equities and derivatives ecosystem has transformed through mobile broking and instant settlement.',
    backgroundContext: 'Retail investors bring deep liquidity but often face asymmetric information, behavioural biases, and automated speed disadvantages.',
    keyFacts: ['SEBI Act 1992 mandates investor protection, market development, and regulation.', 'Disclosures, risk warnings, margin discipline, and T+1 settlement strengthen safety.'],
    argumentsFor: ['Broad retail participation lowers cost of capital and democratises wealth creation.', 'Tech-driven surveillance detects spoofing, pump-and-dump, and circular trading faster.'],
    challengesAndRisks: ['Speculative losses among inexperienced traders erode household savings.', 'Over-regulation can migrate liquidity or raise compliance costs for smaller intermediaries.'],
    criticalAnalysis: 'Effective regulation aligns incentives: transparent disclosures, suitability checks, and algorithmic audit trails outperform blanket bans.',
    examples: ['Exchange-level peak margin rules', 'SCORES grievance portal', 'Verified SEBI master circulars on algo retail access'],
    solutions: ['Tiered product suitability', 'Mandatory risk-disclosure popups', 'Real-time SupTech surveillance', 'Investor education via regional languages'],
    suggestedStructure: 'Intro → Market Growth Context → Investor Risks → Surveillance & Safeguards → Way Forward → Balanced Conclusion.',
  },
  {
    id: 'sebi-mp-1',
    domain: 'Monetary and Fiscal Policy',
    title: 'Coordinating Monetary Tightening with Sustainable Growth',
    promptText: 'Examine why calibrated coordination between monetary policy and fiscal discipline is vital when managing inflation alongside growth ambitions.',
    verifiedDate: '2026-12-04',
    introNote: 'Central banks and treasuries share macroeconomic stability goals but operate different instruments with distinct lags.',
    backgroundContext: 'Following the December 2–4, 2026 MPC statement (rbi.org.in), the Policy Repo Rate stood at 6.00% (stance: Calibrated Tightening; SDF 5.75%, MSF/Bank Rate 6.25%, CRR 3.00%, SLR 18.00%).',
    keyFacts: ['MPC statutory target: 4% ± 2% CPI headline inflation.', 'Fiscal consolidation lowers sovereign borrowing yields, helping monetary transmission.'],
    argumentsFor: ['Credible inflation anchoring protects purchasing power and long-term investor confidence.', 'Targeted capital expenditure boosts supply capacity without stoking wasteful demand.'],
    challengesAndRisks: ['Rate hikes tighten credit for MSMEs and delay private capex.', 'Supply-side food shocks respond sluggishly to policy rates alone.'],
    criticalAnalysis: 'Policy divergence (loose fiscal vs tight monetary) forces unnecessarily high interest rates; coordinated supply-side + fiscal restraint achieves disinflation at lower output cost.',
    examples: ['RBI Dec 2026 calibrated tightening', 'Public capex on logistics reducing cost-push friction'],
    solutions: ['Transparent forward guidance', 'Cold-chain & supply reforms', 'Medium-term debt-to-GDP glide path'],
    suggestedStructure: 'Intro (verified Dec 2026 context) → Mandate Split → Transmission Mechanics → Trade-offs → Policy Mix → Conclusion.',
  },
  ...[
    ['Indian Economy', 'sebi-econ-1', 'Resilient Services, Manufacturing & Capital Formation', 'Discuss the structural priorities required to sustain inclusive, investment-led growth in India over the next decade.', 'Sustained growth requires balancing export-competitive services, domestic manufacturing, and deep long-term corporate bond markets.'],
    ['Banking and Financial System', 'sebi-bank-1', 'Resilience of Commercial Banks & NBFC Interconnectedness', 'Analyse how clean balance sheets, Basel III buffers, and scale-based NBFC oversight jointly reinforce systemic financial stability.', 'Strong asset quality and diversified credit channels shield the economy from external liquidity shocks.'],
    ['Financial Markets', 'sebi-mkt-1', 'Deepening India’s Corporate Bond Market', 'Why does an over-reliance on bank credit constrain long-term infrastructure financing, and how can corporate bond markets fill the gap?', 'Vibrant secondary bond liquidity reduces maturity mismatch in commercial banks and prices long-term risk efficiently.'],
    ['Inflation and Economic Growth', 'sebi-inf-1', 'The Inflation–Growth Trade-Off in Emerging Economies', 'Evaluate whether low, stable inflation is a precondition for durable economic growth rather than a competing policy goal.', 'Predictable prices reduce uncertainty premiums, guiding productive capital allocation over speculative hoarding.'],
    ['Digital Banking and FinTech', 'sebi-fintech-1', 'FinTech Innovation Within Prudential Guardrails', 'Assess how regulatory sandboxes and digital lending norms can nurture FinTech inclusion while curbing predatory practices.', 'Innovation scales sustainably only when consumer trust, transparent APR disclosures, and grievance redressal stay non-negotiable.'],
    ['Artificial Intelligence', 'sebi-ai-1', 'Responsible AI in Capital Markets & Fraud Surveillance', 'Examine the promise and governance risks of deploying Artificial Intelligence across trading, credit underwriting, and regulatory supervision.', 'Explainability, bias auditing, and human-in-the-loop accountability are essential before trusting black-box models with systemic capital flows.'],
    ['Cybersecurity', 'sebi-cyber-1', 'Cyber Resilience as Systemic Financial Risk', 'Discuss why strengthening cyber hygiene across exchanges, depositories, and third-party vendors is vital for market integrity.', 'In real-time interconnected markets, a single vendor breach can trigger settlement disruption and panic far beyond IT downtime.'],
    ['Data Privacy', 'sebi-priv-1', 'Balancing Data-Driven Finance with Individual Privacy', 'Analyse the trade-off between consent-based financial data sharing and protecting citizens against surveillance and profiling risks.', 'Purpose limitation, data minimisation, and verifiable consent architectures reconcile innovation with constitutional privacy norms.'],
    ['Technology in Financial Services', 'sebi-techfin-1', 'Cloud, APIs & Real-Time Market Infrastructure', 'Evaluate how cloud adoption and API ecosystems modernise financial institutions while introducing vendor-concentration challenges.', 'Multi-cloud resilience and clear exit strategies ensure agility without creating single points of systemic failure.'],
    ['Digital India', 'sebi-di-1', 'India’s Digital Public Infrastructure as Economic Enabler', 'Discuss how interoperable public rails (identity, payments, consent) lower transaction costs and formalise micro-enterprises.', 'Open protocol DPI fosters private innovation while preventing winner-take-all monopolisation.'],
    ['Financial Inclusion', 'sebi-fi-1', 'From Basic Accounts to Capital-Market Literacy', 'How can digital tools and vernacular education accelerate safe, meaningful participation across rural and semi-urban India?', 'True inclusion blends low-friction access with fraud awareness, affordable insurance, and trustworthy advisory channels.'],
    ['Corporate Governance', 'sebi-cg-1', 'Independent Directors & Minority Shareholder Protection', 'Evaluate why board independence, related-party scrutiny, and audit quality determine capital market valuations and global trust.', 'Transparent governance lowers the equity risk premium, rewarding well-run firms with cheaper capital.'],
    ['Sustainable Development', 'sebi-esg-1', 'Green Finance, ESG Disclosures & Preventing Greenwashing', 'Discuss how credible sustainability disclosures help channel global capital into genuine climate transition projects.', 'Standardised taxonomies and third-party assurance distinguish real decarbonisation from marketing-led greenwashing.'],
    ['Global Economic Developments', 'sebi-glob-1', 'Navigating Global Fragmentation & Volatile Capital Flows', 'Examine how emerging markets insulate domestic financial stability amid geopolitical shocks, tariffs, and shifting global rates.', 'Adequate forex buffers, diversified trade partners, and flexible exchange rates absorb external shocks more smoothly.'],
    ['Emerging Technology and its Economic Impact', 'sebi-emtech-1', 'Tokenisation, Quantum Risk & Future Market Plumbing', 'Analyse how emerging technologies reshape settlement speed, cryptographic security, and workforce skills across finance.', 'Proactive readiness—like post-quantum crypto migration planning—prevents costly reactive crises.'],
  ].map(([domain, id, title, promptText, introNote]) => ({
    id,
    domain: domain as SebiEnglishDomain,
    title,
    promptText,
    introNote,
    backgroundContext: `Core SEBI Grade A Descriptive domain addressing structural interplay between ${domain.toLowerCase()}, investor trust, and India’s regulatory framework.`,
    keyFacts: [
      `Connect claims to transparent institutions, measurable outcomes, and market integrity.`,
      `Distinguish short-term tactical gains from medium-term systemic resilience.`,
    ],
    argumentsFor: [
      `Improves capital allocation efficiency, transparency, and access for households/MSMEs.`,
      `Strengthens global competitiveness and investor confidence in Indian markets.`,
    ],
    challengesAndRisks: [
      `Implementation gaps, asymmetry of information, and uneven digital readiness.`,
      `Compliance burden vs agility trade-off for smaller regulated entities.`,
    ],
    criticalAnalysis: `Strong officer-grade essays weigh competing stakeholders—retail investors, intermediaries, issuers, and regulators—rather than offering one-sided praise.`,
    examples: [`SEBI disclosure & governance standards`, `Digital public rails & automated surveillance`, `Risk-based prudential supervision`],
    solutions: [`Clear rules with principle-based flexibility`, `Independent audit & disclosure metrics`, `Capacity building and stakeholder awareness`],
    suggestedStructure: `Intro (Context + Thesis) → Drivers & Benefits → Key Risks → Balanced Analysis → Actionable Policy Way Forward → Synthesis Conclusion.`,
  })),
];

export const SEBI_PRECIS_PASSAGES: SebiPrecisPassage[] = [
  {
    id: 'precis-1',
    title: 'Algorithmic Trading & Market Surveillance',
    topicArea: 'SEBI & Capital Markets',
    passageText: `Modern securities markets have transitioned decisively from noisy physical trading floors to silent, ultra-fast electronic matching engines governed by algorithms. Algorithmic trading delivers undeniable efficiencies: it narrows bid-ask spreads, eliminates manual order-entry errors, executes large institutional blocks with minimal market impact, and integrates information across fragmented venues in microseconds. Yet the very speed that sharpens price discovery also magnifies systemic fragility. Poorly tested algorithms can trigger feedback loops, flash crashes, or runaway orders before human supervisors intervene. Equally concerning is the structural asymmetry between well-funded quantitative firms equipped with co-located servers and ordinary retail investors trading via standard mobile interfaces. Regulators therefore confront a delicate balancing act. Outright prohibition of automation would forfeit liquidity and raise transaction costs for pension funds and long-term savers alike. Conversely, laissez-faire oversight invites manipulative practices such as spoofing, layering, and momentum ignition, undermining public trust in market fairness. The prudent regulatory path lies in rigorous technical governance: mandatory pre-trade risk controls, kill-switch protocols, periodic stress testing, unique order-tagging for auditability, and continuous real-time surveillance capable of matching algorithmic velocity. Only when efficiency advances inside transparent guardrails can automated markets serve the broader economy reliably.`,
    originalWordCount: 193,
    targetMinWords: 58,
    targetMaxWords: 72,
    modelTitle: 'Balancing Efficiency and Oversight in Algorithmic Markets',
    modelPrecis: `Electronic algorithmic trading enhances market efficiency by reducing spreads, execution errors, and impact costs, yet its speed creates risks of flash crashes, manipulation, and unfair asymmetry against retail investors. Rather than banning automation and losing liquidity, regulators must enforce pre-trade risk controls, kill-switches, audit tagging, and real-time surveillance so technological innovation operates safely within transparent investor-protection guardrails.`,
  },
  {
    id: 'precis-2',
    title: 'Corporate Governance & Minority Trust',
    topicArea: 'Corporate Governance',
    passageText: `Corporate governance is often mistaken for an administrative checklist of board meetings, statutory filings, and independent-director quotas. In reality, it is the invisible bedrock of capital formation. When promoters treat listed companies as personal extensions rather than fiduciaries managing public savings, related-party transactions, opaque fund diversions, and compromised audits rapidly erode minority shareholder confidence. Investors respond rationally by demanding higher risk premiums, pushing borrowing costs up even for honest enterprises across the same market. Conversely, firms demonstrating timely disclosures, empowered audit committees, and fair treatment of minority voices attract patient domestic and foreign capital at lower valuations of risk. Regulators play an indispensable role through disclosure norms and enforcement, yet legislation alone cannot substitute for ethical boardroom culture. Independent directors must exercise genuine skepticism rather than rubber-stamp management proposals, while institutional investors should actively use stewardship codes and voting rights to hold boards accountable. Over time, strong governance converts compliance from a perceived cost into a durable competitive advantage supporting deeper, healthier equity markets.`,
    originalWordCount: 162,
    targetMinWords: 48,
    targetMaxWords: 62,
    modelTitle: 'Corporate Governance as the Bedrock of Capital Markets',
    modelPrecis: `Beyond statutory checklists, strong corporate governance sustains investor trust and lowers capital costs. Weak oversight and related-party abuses penalise minority shareholders and entire markets through higher risk premiums. Alongside firm regulatory enforcement, truly independent directors and active institutional stewardship must cultivate ethical boardrooms, turning transparent governance into a lasting competitive advantage.`,
  },
  {
    id: 'precis-3',
    title: 'Cyber Resilience in Financial Plumbing',
    topicArea: 'Cybersecurity',
    passageText: `For decades, financial institutions treated cybersecurity as a peripheral IT maintenance expense confined to firewalls and antivirus updates. That mindset is dangerously obsolete. Contemporary settlement systems, clearing corporations, depositories, and payment networks are tightly interconnected through APIs and shared cloud vendors. A ransomware attack or misconfigured update inside a single third-party software supplier can cascade across trading venues, delaying settlements, distorting asset pricing, and eroding depositor confidence within hours. Consequently, central banks and securities regulators now classify cyber resilience as a core pillar of systemic financial stability. Effective defence demands moving beyond perimeter walls toward zero-trust architecture, continuous anomaly monitoring, immutable offline backups, and routine red-team simulations that include third-party service providers. Equally vital is rapid, transparent incident reporting so peers can patch shared vulnerabilities before attackers exploit them widely. Technology cannot promise zero breaches, yet disciplined preparation ensures institutions detect intrusions swiftly, contain contagion, and restore critical market services safely.`,
    originalWordCount: 152,
    targetMinWords: 45,
    targetMaxWords: 58,
    modelTitle: 'Cyber Resilience as Systemic Financial Stability',
    modelPrecis: `Because modern financial markets rely on interconnected APIs and cloud vendors, a single third-party breach can trigger systemic disruption—making cybersecurity a core stability issue rather than an IT expense. Institutions must adopt zero-trust defences, offline backups, vendor stress-testing, and swift incident sharing to contain breaches and maintain uninterrupted market operations.`,
  },
];

export const SEBI_COMP_PASSAGES: SebiCompPassage[] = [
  {
    id: 'comp-1',
    title: 'Greenwashing & Credible Transition Finance',
    topicArea: 'Sustainable Development',
    passageText: `Global institutional investors are steering trillions toward assets labelled "sustainable" or "green", reflecting both moral concern and rising awareness of climate-related financial risks. Yet rapid demand has outpaced standardised verification, giving rise to "greenwashing"—the practice of exaggerating environmental credentials through selective disclosures or vague pledges without measurable emissions cuts. Greenwashing harms markets in two distinct ways. First, it misleads conscientious investors and misallocates capital away from genuine decarbonisation projects. Second, once exposed, it triggers reputational backlash and sudden repricing of entire asset classes. Encouragingly, securities regulators worldwide are moving from voluntary ESG narratives toward auditable, comparable reporting taxonomies backed by independent third-party assurance. Skeptics argue that stricter verification imposes heavy reporting burdens on mid-sized firms, potentially deterring them from issuing green bonds altogether. However, credible disclosure frameworks need not be rigid one-size-fits-all mandates: proportional phasing allows smaller issuers time to build data systems while protecting the integrity of the "green" label. Ultimately, markets can finance climate transition efficiently only when sustainability metrics command the same analytical rigour as audited financial statements.`,
    mcqs: [
      {
        question: 'According to the passage, what is the primary driver behind the rise of greenwashing?',
        options: ['A. Lack of investor interest in climate assets', 'B. Rapid demand outpacing standardised verification', 'C. Mandatory third-party audits', 'D. Excess regulation on mid-sized issuers', 'E. Decline in global green bond supply'],
        correctAnswer: 'B',
        explanation: 'The passage explicitly states "rapid demand has outpaced standardised verification, giving rise to greenwashing".',
      },
      {
        question: 'Which statement best reflects the author’s tone regarding stricter ESG verification?',
        options: ['A. Dismissive and cynical', 'B. Unconditionally opposed', 'C. Measured and constructively supportive', 'D. Alarmist and pessimistic', 'E. Purely neutral without stance'],
        correctAnswer: 'C',
        explanation: 'The author endorses rigorous assurance while acknowledging SME concerns via proportional phasing.',
      },
      {
        question: 'In context, "proportional phasing" most closely implies:',
        options: ['A. Exempting all large corporations permanently', 'B. Gradual, size-appropriate implementation timelines', 'C. Replacing financial statements with ESG scores', 'D. Banning voluntary climate pledges', 'E. Reducing audit accuracy for green bonds'],
        correctAnswer: 'B',
        explanation: 'Proportional phasing gives smaller issuers time to build data systems without sacrificing label integrity.',
      },
    ],
    descriptiveQuestions: [
      { question: 'Summarise the two distinct ways in which greenwashing damages capital markets according to the passage.', skillTag: 'Main Idea / Extraction', marks: 15, modelPoint: '(1) Misleads investors and misallocates capital away from genuine decarbonisation; (2) Triggers reputational backlash and sudden repricing once exposed.' },
      { question: 'Evaluate the author’s response to skeptics who warn stricter ESG rules hurt mid-sized firms. Is it a fact or a reasoned policy opinion?', skillTag: 'Fact vs Opinion / Critical Interpretation', marks: 15, modelPoint: 'Reasoned policy opinion proposing proportional phasing to balance data-system build time for smaller issuers against label integrity.' },
    ],
  },
  {
    id: 'comp-2',
    title: 'Consent Architecture & Digital Financial Inclusion',
    topicArea: 'Digital Banking & Data Privacy',
    passageText: `Traditional credit underwriting favoured borrowers who possessed physical collateral or years of salaried bank statements, systematically excluding gig workers, small merchants, and rural micro-enterprises despite healthy daily cash flows. India’s consent-based data-sharing architecture seeks to close this gap by allowing individuals to securely share verified digital records—such as GST filings, utility payments, and bank-account cash-flow summaries—directly with licensed lenders. Unlike opaque data brokers, such frameworks promise granular, revocable consent: borrowers decide what data leaves a repository, for which purpose, and for how long. Nonetheless, architecture alone cannot guarantee inclusion or privacy. Low digital literacy may leave vulnerable applicants clicking "accept" without grasping downstream implications, while poorly audited lenders could still deploy biased scoring algorithms that replicate legacy exclusions under a technological veneer. Realising equitable credit therefore requires pairing robust privacy protocols with plain-language consent screens, strict purpose limitation, explainable credit models, and swift redressal when automated decisions misfire.`,
    mcqs: [
      {
        question: 'Which feature distinguishes consent-based frameworks from opaque data brokers?',
        options: ['A. Permanent unrestricted sharing', 'B. Granular, revocable, purpose-bound consent', 'C. Mandatory physical collateral', 'D. Elimination of all credit assessments', 'E. Removal of licensed lenders'],
        correctAnswer: 'B',
        explanation: 'The passage highlights borrowers control what data is shared, for which purpose, and for how long.',
      },
      {
        question: 'What risk persists even with a well-designed data-sharing architecture?',
        options: ['A. Complete halt in GST filing', 'B. Automated models replicating legacy biases and consent fatigue', 'C. Excess collateral held by gig workers', 'D. Over-reliance on physical branches', 'E. Zero digital transactions'],
        correctAnswer: 'B',
        explanation: 'Low digital literacy ("accept" without reading) and biased scoring algorithms remain risks.',
      },
    ],
    descriptiveQuestions: [
      { question: 'Why did traditional credit underwriting exclude gig workers and micro-enterprises despite healthy cash flows?', skillTag: 'Inference & Cause', marks: 15, modelPoint: 'Reliance on physical collateral and long salaried bank histories excluded cash-flow-healthy informal borrowers.' },
      { question: 'List three safeguards the author argues are essential to make digital credit truly equitable.', skillTag: 'Synthesis', marks: 15, modelPoint: 'Plain-language consent screens, strict purpose limitation, explainable credit models, and swift redressal for automated errors.' },
    ],
  },
];
