import { RbiEssayDomain } from '@/lib/types/rbi';

export interface RbiEssayPrompt {
  id: string;
  domain: RbiEssayDomain;
  title: string;
  promptText: string;
  keyDimensions: string[];
  difficulty: 'easy' | 'medium' | 'hard';
}

/**
 * Balanced 34-prompt non-repeating bank spanning ALL 17 requested RBI Essay domains (2 distinct angles per domain).
 */
export const RBI_ESSAY_PROMPTS: RbiEssayPrompt[] = [
  { id: 'ind-econ-1', domain: 'Indian Economy', title: 'Manufacturing vs Services-Led Growth', promptText: 'Can India achieve sustained high growth primarily through services, or is revitalising labour-intensive manufacturing indispensable? Discuss with balanced arguments.', keyDimensions: ['Employment elasticity', 'PLI & infrastructure', 'Export competitiveness', 'Skilling'], difficulty: 'medium' },
  { id: 'ind-econ-2', domain: 'Indian Economy', title: 'Formalisation of the Indian Economy', promptText: 'Evaluate how GST, digital payments, and social-security registration are transforming India’s informal economy into a formal one.', keyDimensions: ['Productivity', 'Credit access', 'Compliance burden on MSMEs', 'Policy support'], difficulty: 'medium' },
  { id: 'bank-1', domain: 'Banking and Financial System', title: 'Asset Quality & Credit Governance', promptText: 'Strong balance sheets are essential for resilient growth. Discuss the institutional lessons India’s banking sector learned from the twin-balance-sheet challenge.', keyDimensions: ['IBC', 'Asset quality review', 'Risk pricing', 'Corporate governance'], difficulty: 'hard' },
  { id: 'bank-2', domain: 'Banking and Financial System', title: 'Role of NBFCs in Last-Mile Credit', promptText: 'Examine how Non-Banking Financial Companies complement commercial banks while requiring calibrated regulatory oversight.', keyDimensions: ['MSME & retail reach', 'Scale-based regulation', 'ALM risk', 'Interconnectedness'], difficulty: 'medium' },
  { id: 'rbi-mp-1', domain: 'RBI and Monetary Policy', title: 'Inflation Targeting vs Growth Trade-Off', promptText: 'Should central banks prioritise price stability strictly over short-term economic growth during supply-side inflation shocks? Analyse in the Indian context.', keyDimensions: ['Flexible inflation targeting', 'Supply vs demand shocks', 'Transmission lags', 'Credibility'], difficulty: 'hard' },
  { id: 'rbi-mp-2', domain: 'RBI and Monetary Policy', title: 'CBDC (e-Rupee) and Central Banking', promptText: 'Assess the opportunities and structural risks of introducing a retail Central Bank Digital Currency alongside existing instant payment rails.', keyDimensions: ['Settlement finality', 'Bank disintermediation', 'Offline access', 'Privacy'], difficulty: 'medium' },
  { id: 'fi-1', domain: 'Financial Inclusion', title: 'From Access to Active Usage', promptText: 'Opening bank accounts was the first milestone of financial inclusion. What steps are needed to convert access into meaningful credit, insurance, and pension adoption?', keyDimensions: ['Financial literacy', 'Gender gap', 'Micro-insurance', 'Trust & grievance redressal'], difficulty: 'easy' },
  { id: 'fi-2', domain: 'Financial Inclusion', title: 'Digital Literacy for Rural Inclusion', promptText: 'Discuss how bridging rural digital and financial literacy gaps determines the success of modern inclusion initiatives.', keyDimensions: ['Vernacular interfaces', 'BC network', 'Cyber fraud awareness', 'Self-help groups'], difficulty: 'easy' },
  { id: 'dp-1', domain: 'Digital Payments', title: 'Globalisation of India’s Digital Public Infrastructure', promptText: 'Analyse the economic and diplomatic potential of UPI and India’s Digital Public Infrastructure for cross-border remittances and trade.', keyDimensions: ['Remittance cost', 'Interoperability', 'Bilateral linkages', 'Data sovereignty'], difficulty: 'medium' },
  { id: 'dp-2', domain: 'Digital Payments', title: 'Cashless Convenience vs Operational Resilience', promptText: 'As digital transactions surge, examine why uptime, offline payment fallback, and consumer protection must keep pace with innovation.', keyDimensions: ['Peak-load resilience', 'Dispute resolution', 'Zero-MDR sustainability', 'Inclusion of elderly'], difficulty: 'medium' },
  { id: 'fintech-1', domain: 'FinTech', title: 'Balancing FinTech Innovation and Consumer Protection', promptText: 'Rapidly scaling FinTech lenders expand credit access but introduce conduct risks. How should regulators strike a balance between innovation and prudential safety?', keyDimensions: ['Regulatory sandboxes', 'Digital lending guidelines', 'Predatory rates', 'Account Aggregator'], difficulty: 'hard' },
  { id: 'fintech-2', domain: 'FinTech', title: 'Open Banking & Account Aggregator Ecosystem', promptText: 'How can consent-based financial data sharing democratise MSME and household credit in India?', keyDimensions: ['Cash-flow lending', 'Consent architecture', 'Data privacy', 'Bank-FinTech partnership'], difficulty: 'medium' },
  { id: 'ai-1', domain: 'Artificial Intelligence', title: 'AI in Banking & Supervisory Oversight', promptText: 'Evaluate how Artificial Intelligence can enhance fraud detection and credit underwriting while creating new algorithmic bias and explainability risks.', keyDimensions: ['Explainability', 'Data bias', 'SupTech/RegTech', 'Model governance'], difficulty: 'hard' },
  { id: 'ai-2', domain: 'Artificial Intelligence', title: 'Generative AI and Knowledge Jobs', promptText: 'Will Generative AI augment human productivity or displace entry-level knowledge workers in developing economies? Discuss policy responses.', keyDimensions: ['Reskilling', 'Productivity gains', 'Digital divide', 'Ethics & accountability'], difficulty: 'medium' },
  { id: 'cyber-1', domain: 'Cybersecurity', title: 'Cyber Resilience in Financial Infrastructure', promptText: 'With growing digital interconnectedness, why is cybersecurity now a core systemic financial stability issue rather than merely an IT concern?', keyDimensions: ['Third-party vendor risk', 'Incident response', 'Zero-trust', 'Public trust'], difficulty: 'hard' },
  { id: 'cyber-2', domain: 'Cybersecurity', title: 'Combating Digital Financial Frauds', promptText: 'Examine the structural, technological, and behavioural measures required to curb rising online phishing and mule-account scams.', keyDimensions: ['AI anomaly detection', 'Consumer awareness', 'Law-enforcement coordination', 'Liability rules'], difficulty: 'medium' },
  { id: 'eg-1', domain: 'Economic Growth', title: 'Infrastructure Investment as Growth Multiplier', promptText: 'Assess the role of sustained public capital expenditure in crowding in private investment and raising India’s medium-term growth potential.', keyDimensions: ['Fiscal space', 'Logistics costs', 'Private capex', 'Project execution'], difficulty: 'medium' },
  { id: 'eg-2', domain: 'Economic Growth', title: 'Demographic Dividend: Opportunity or Risk?', promptText: 'India’s young workforce offers a historic economic window. Discuss the conditions required to turn demographic potential into high-income growth.', keyDimensions: ['Health & nutrition', 'Female LFPR', 'Job quality', 'Vocational skills'], difficulty: 'easy' },
  { id: 'inf-1', domain: 'Inflation', title: 'Food Inflation & Monetary Transmission', promptText: 'Why does volatile food inflation complicate household expectations and monetary policy decisions in emerging economies?', keyDimensions: ['CPI weightage', 'Supply chains', 'Cold storage', 'Anchoring expectations'], difficulty: 'hard' },
  { id: 'inf-2', domain: 'Inflation', title: 'Social Cost of Persistent Inflation', promptText: 'Explain why inflation is often described as a regressive tax on fixed-income and low-income households.', keyDimensions: ['Real wages', 'Savings erosion', 'Distribution impact', 'Social safety nets'], difficulty: 'easy' },
  { id: 'emp-1', domain: 'Employment', title: 'Gig Economy: Flexibility vs Social Security', promptText: 'Discuss how policy frameworks can foster platform-economy job creation while ensuring minimum social protection and fair conditions for gig workers.', keyDimensions: ['Portability of benefits', 'Income volatility', 'Algorithmic fairness', 'Skill progression'], difficulty: 'medium' },
  { id: 'emp-2', domain: 'Employment', title: 'Bridging India’s Employability Gap', promptText: 'Why do high graduation rates coexist with persistent industry skill shortages? Propose practical reforms.', keyDimensions: ['Apprenticeships', 'Curriculum alignment', 'Industry-academia ties', 'Lifelong learning'], difficulty: 'easy' },
  { id: 'edu-1', domain: 'Education', title: 'Foundational Literacy and Numeracy', promptText: 'Analyse why strengthening primary-level learning outcomes yields higher long-term economic returns than expanding higher education alone.', keyDimensions: ['Human capital', 'Teacher training', 'Learning poverty', 'Equity'], difficulty: 'easy' },
  { id: 'edu-2', domain: 'Education', title: 'EdTech: Complement or Substitute for Classrooms?', promptText: 'Evaluate the promise and equity limitations of digital learning tools in improving educational outcomes across India.', keyDimensions: ['Bandwidth gap', 'Pedagogy', 'Personalisation', 'Screen fatigue'], difficulty: 'medium' },
  { id: 'clim-1', domain: 'Climate Change', title: 'Green Finance & Climate Risk in Banking', promptText: 'Discuss why climate change poses physical and transition risks to financial institutions and how green finance can support decarbonisation.', keyDimensions: ['Stranded assets', 'Sovereign green bonds', 'Disclosure taxonomy', 'Adaptation funding'], difficulty: 'hard' },
  { id: 'clim-2', domain: 'Climate Change', title: 'Energy Transition and Economic Competitiveness', promptText: 'How can India balance rapid renewable energy expansion with reliable, affordable baseload power for industrial growth?', keyDimensions: ['Storage & grid', 'Critical minerals', 'Just transition', 'Domestic manufacturing'], difficulty: 'hard' },
  { id: 'sd-1', domain: 'Sustainable Development', title: 'Circular Economy & Resource Efficiency', promptText: 'Examine how shifting from a linear "take-make-dispose" model to a circular economy can reduce import dependence and environmental stress.', keyDimensions: ['E-waste recycling', 'Green jobs', 'Design incentives', 'Urban local bodies'], difficulty: 'medium' },
  { id: 'sd-2', domain: 'Sustainable Development', title: 'Sustainable Urbanisation in India', promptText: 'As Indian cities drive GDP growth, what governance and financing reforms are vital to make urban expansion liveable and climate-resilient?', keyDimensions: ['Municipal bonds', 'Public transit', 'Drainage & heat stress', 'Affordable housing'], difficulty: 'medium' },
  { id: 'soc-1', domain: 'Social and Economic Issues', title: 'Increasing Female Labour Force Participation', promptText: 'Boosting women’s economic participation could substantially raise national output. Examine key structural barriers and practical policy enablers.', keyDimensions: ['Care economy', 'Safe transport', 'Flexible work', 'Asset ownership'], difficulty: 'medium' },
  { id: 'soc-2', domain: 'Social and Economic Issues', title: 'Income Inequality and Inclusive Growth', promptText: 'Evaluate how targeted fiscal transfers, quality public health, and competitive markets can foster growth that narrows inequality.', keyDimensions: ['Gini dynamics', 'Equal opportunity', 'DBT', 'Tax progressivity'], difficulty: 'hard' },
  { id: 'tech-1', domain: 'Technology and Society', title: 'Data Privacy in a Digital Democracy', promptText: 'Analyse the trade-offs between data-driven public/private innovation and individuals’ constitutional right to privacy.', keyDimensions: ['DPDP principles', 'Consent fatigue', 'Cross-border flows', 'Accountability'], difficulty: 'medium' },
  { id: 'tech-2', domain: 'Technology and Society', title: 'Misinformation, Deepfakes & Public Trust', promptText: 'Discuss the risks synthetic media pose to markets, financial stability, and democratic discourse, and propose multi-stakeholder safeguards.', keyDimensions: ['Watermarking', 'Platform liability', 'Media literacy', 'Market panics'], difficulty: 'medium' },
  { id: 'gov-1', domain: 'Governance and Development', title: 'Ease of Doing Business vs Regulatory Credibility', promptText: 'Why does predictable, transparent regulation matter as much as deregulation for attracting long-term investment?', keyDimensions: ['Contract enforcement', 'Tax certainty', 'Regulatory impact assessment', 'Institutional trust'], difficulty: 'hard' },
  { id: 'gov-2', domain: 'Governance and Development', title: 'Cooperative Federalism in Economic Reforms', promptText: 'Examine why Centre–State coordination is decisive in implementing reforms across land, labour, power, and fiscal management.', keyDimensions: ['Finance Commission', 'GST Council', 'State capex', 'Local governance'], difficulty: 'hard' },
];

export const RBI_ESSAY_LEVELS = [
  {
    level: 1,
    title: 'Level 1 – Fundamentals',
    goal: 'Master topic decoding, central thesis, brainstorming, and clean 3-part essay structure.',
    modules: [
      'Understand directive words: Discuss, Analyse, Evaluate, Examine, Critically Assess.',
      'Draft a single crisp central argument (thesis statement) answering the exact question.',
      'Brainstorm 4–5 distinct dimensions using PESTEL (Political, Economic, Social, Tech, Environmental, Legal).',
      'Build an engaging 35–50 word Introduction (hook + context + thesis line).',
      'Write focused Body Paragraphs (1 main idea per paragraph: Point → Evidence → Explanation).',
      'Conclude calmly with a forward-looking, balanced takeaway (never introduce brand-new facts).',
    ],
    sampleBlueprint: 'Intro (40w): Context + Thesis → Body 1 (75w): Core Drivers → Body 2 (75w): Challenges → Body 3 (60w): Way Forward → Conclusion (40w): Balanced Synthesis.',
  },
  {
    level: 2,
    title: 'Level 2 – Structure and Coherence',
    goal: 'Create logical flow across multi-dimensional arguments backed by concrete examples and balanced recommendations.',
    modules: [
      'Introduction + crisp background grounding the issue in India’s macro/institutional reality.',
      'Context and relevance: why this issue matters NOW for regulators, households, or growth.',
      'Multi-dimensional coverage: demand/supply, short-term/long-term, rural/urban, public/private.',
      'Concrete evidence: cite verified frameworks (e.g. RBI MPC, IBC, Account Aggregator, Basel III, UPI).',
      'Challenges and limitations: explicitly acknowledge trade-offs and implementation bottlenecks.',
      'Actionable solutions and recommendations tied directly to the bottlenecks raised.',
      'Smooth transition words (Consequently, Conversely, Nevertheless, Building on this).',
    ],
    sampleBlueprint: 'Ensure every body paragraph starts with a clear topic sentence and links backward/forward without repeating the same phrasing.',
  },
  {
    level: 3,
    title: 'Level 3 – Advanced Analytical Writing',
    goal: 'Elevate prose to top-decile officer standard with evidence-based reasoning, economy, and sharp synthesis.',
    modules: [
      'Critical analysis: weigh competing viewpoints rather than listing generic pros and cons.',
      'Logical causality: explain HOW and WHY a policy produces second-order effects (e.g. rate hike → credit cost → investment lag).',
      'Economic & institutional lens: connect monetary, fiscal, regulatory, and structural dynamics seamlessly.',
      'Link verified current affairs naturally to foundational concepts without name-dropping dates.',
      'Eliminate filler, tautologies, and repeated adjectives ("very important", "huge problem").',
      'Maintain crisp sentence variety: mix short decisive claims with balanced analytical sentences.',
    ],
    sampleBlueprint: 'Replace generic lines ("Government should take steps") with specific levers ("Targeted skilling vouchers aligned with district MSME clusters...").',
  },
];

export const RBI_DAILY_WRITING_PROGRAMME = [
  { day: 1, title: 'Introduction & Conclusion Mastery', task: 'Write ONLY a crisp Introduction (40–50w) and balanced Conclusion (40–50w) for a chosen topic.', focus: 'Clarity, thesis sharpness, zero filler.', suggestedMode: 'single_practice' as const, defaultMinutes: 12 },
  { day: 2, title: 'Body Paragraph Development', task: 'Draft 2–3 structured body paragraphs using Point → Evidence → Analysis → Mini-link.', focus: 'Multi-dimensional depth & concrete examples.', suggestedMode: 'single_practice' as const, defaultMinutes: 18 },
  { day: 3, title: 'Complete Single Essay', task: 'Write one full 250–350 word essay integrating Intro, 3 Body Paragraphs, Challenges, Way Forward & Conclusion.', focus: 'Coherence, transitions & word-limit discipline.', suggestedMode: 'single_practice' as const, defaultMinutes: 25 },
  { day: 4, title: 'Analytical & Argument-Based Essay', task: 'Take a HARD policy-trade-off topic (e.g. Inflation vs Growth or AI Bias) and present balanced counter-arguments.', focus: 'Analytical depth (15%) & Content (20%).', suggestedMode: 'single_practice' as const, defaultMinutes: 25 },
  { day: 5, title: 'Rewrite Previously Evaluated Essay', task: 'Pick a past evaluated essay from History and rewrite it applying EVERY grammar, structure, and dimension tip.', focus: 'Measurable score & grammar delta.', suggestedMode: 'single_practice' as const, defaultMinutes: 22 },
  { day: 6, title: 'Two-Essay Timed Mock (30 Marks)', task: 'Complete BOTH essays under exam-like timer conditions with zero external references.', focus: 'Pacing, stamina & consistent quality across 2 topics.', suggestedMode: 'timed_mock_2_essay' as const, defaultMinutes: 45 },
  { day: 7, title: 'Mistake Review & Comparison', task: 'Review your Week’s grammar fixes, repetitive sentences, weak arguments, and compare score trajectory.', focus: 'Targeted error log before starting next cycle.', suggestedMode: 'single_practice' as const, defaultMinutes: 15 },
];
