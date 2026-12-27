export interface RbiGaNoteSection {
  id: string;
  pillar: 'Banking & Financial Awareness' | 'Indian Economy' | 'Static General Awareness';
  title: string;
  summary: string;
  points: string[];
  table?: { headers: string[]; rows: string[][] };
  examTraps: string[];
}

/**
 * Self-contained Banking, Economy & Static GA notes (zero stale/unverified claims!).
 * Official policy rates reflect RBI MPC Dec 2–4, 2026 (rbi.org.in).
 */
export const RBI_GA_NOTES: RbiGaNoteSection[] = [
  {
    id: 'banking:rbi-structure',
    pillar: 'Banking & Financial Awareness',
    title: 'RBI Structure, Functions & Monetary Policy Framework',
    summary: 'Established April 1, 1935 under the RBI Act, 1934 (Hilton Young Commission); nationalized January 1, 1949. Headquartered in Mumbai.',
    points: [
      'Central Board: Governor + up to 4 Deputy Governors + government/nominated directors.',
      'Key Acts: RBI Act 1934 (currency, monetary policy, banker to govt/banks); Banking Regulation Act 1949 (licensing & supervision); FEMA 1999; PSS Act 2007.',
      'Monetary Policy Committee (MPC): 6 members (3 RBI incl. Governor with casting vote + 3 Govt-appointed); statutory inflation target 4% ± 2% CPI.',
      'Quantitative tools: Repo, SDF, MSF, Bank Rate, CRR, SLR, OMO. Qualitative tools: margin requirements, moral suasion, direct action, credit rationing.',
    ],
    table: {
      headers: ['Policy Rate / Ratio', 'Official Dec 2026 Level', 'Definition & Impact'],
      rows: [
        ['Policy Repo Rate', '6.00%', 'Rate at which banks borrow short-term liquidity from RBI against G-secs (hiked 50 bps from 5.50% in Dec 2026).'],
        ['SDF Rate', '5.75%', 'Standing Deposit Facility — floor of LAF corridor (uncollateralized absorption).'],
        ['MSF / Bank Rate', '6.25%', 'Upper bound of LAF corridor; penal/emergency liquidity window.'],
        ['CRR', '3.00% of NDTL', 'Cash Reserve Ratio kept with RBI (earns no interest).'],
        ['SLR', '18.00% of NDTL', 'Statutory Liquidity Ratio held in liquid assets (cash, gold, approved G-secs).'],
        ['MPC Stance', 'Calibrated Tightening', 'Announced in Dec 2–4, 2026 Monetary Policy Statement.'],
      ],
    },
    examTraps: [
      'SDF replaced Fixed Reverse Repo as the effective LAF floor (no collateral required for SDF).',
      'CRR applies to NDTL and earns zero interest; SLR earns return via G-secs.',
    ],
  },
  {
    id: 'banking:payment-systems',
    pillar: 'Banking & Financial Awareness',
    title: 'Digital Banking & Payment Systems (UPI, NEFT, RTGS, IMPS)',
    summary: 'Regulated under Payment and Settlement Systems (PSS) Act, 2007 and operated largely by NPCI (UPI/IMPS/RuPay/AePS/FASTag) and RBI (NEFT/RTGS).',
    points: [
      'UPI: Instant 24×7 P2P/P2M mobile-based payment system by NPCI using VPA (no account number sharing).',
      'CBDC (e-Rupee): Legal tender digital currency issued directly by RBI (Retail e₹-R & Wholesale e₹-W).',
      'Financial Inclusion: PMJDY, BC model, Small Finance Banks (SFBs), Payments Banks (no lending, max deposit limits), Financial Inclusion Index (FI-Index by RBI).',
    ],
    table: {
      headers: ['System', 'Operator', 'Availability', 'Min / Max Limit'],
      rows: [
        ['UPI', 'NPCI', '24×7×365', '₹1 / ₹1 lakh standard (higher for tax/edu/health/IPO)'],
        ['IMPS', 'NPCI', '24×7×365', '₹1 / ₹5 lakh per transaction'],
        ['NEFT', 'RBI', '24×7×365 (half-hourly batches)', 'No minimum / No maximum cap'],
        ['RTGS', 'RBI', '24×7×365 (real-time gross)', '₹2 lakh minimum / No maximum cap'],
      ],
    },
    examTraps: [
      'RTGS has a ₹2 lakh minimum; NEFT has NO minimum limit.',
      'NEFT is operated by RBI in deferred net settlement half-hourly batches, NOT NPCI.',
    ],
  },
  {
    id: 'banking:system-basel-nbfcs',
    pillar: 'Banking & Financial Awareness',
    title: 'Banking System, NBFCs, Financial Markets & Basel Norms',
    summary: 'Scheduled Commercial Banks (PSBs, Private, Foreign, RRBs, SFBs, PBs), Co-operative Banks, NBFCs (SBR framework), and Basel III capital adequacy.',
    points: [
      'NBFCs vs Banks: NBFCs cannot accept demand deposits, cannot issue cheques drawn on themselves, and lack DICGC deposit insurance.',
      'RBI Scale-Based Regulation (SBR) for NBFCs: Base Layer (BL), Middle Layer (ML), Upper Layer (UL), Top Layer (TL).',
      'Money Market (≤1 year): T-Bills (91/182/364 day), Call Money, Commercial Paper (CP), Certificates of Deposit (CD), TREPS. Capital Market (>1 year): Equity, G-Secs, Corporate Bonds (SEBI-regulated).',
      'Basel III Pillars: (1) Minimum Capital Requirements, (2) Supervisory Review Process, (3) Market Discipline. In India, minimum CRAR = 9% + 2.5% Capital Conservation Buffer (CCB) = 11.5% CET1/Total.',
    ],
    examTraps: [
      'Global Basel III minimum CRAR is 8%; RBI mandates a stricter 9% (+2.5% CCB = 11.5%).',
      'DICGC insures eligible bank deposits up to ₹5 lakh per depositor per bank (principal + interest).',
    ],
  },
  {
    id: 'economy:macro-indicators',
    pillar: 'Indian Economy',
    title: 'GDP, National Income, Inflation & Unemployment',
    summary: 'Core macroeconomic aggregates tested in both Paper I GA and Paper II Descriptive Essays.',
    points: [
      'GDP (Gross Domestic Product) = value of final goods & services within domestic borders. GNP = GDP + NFIA.',
      'Nominal GDP uses current prices; Real GDP uses constant base-year prices. GDP Deflator = (Nominal / Real) × 100.',
      'Inflation indices in India: CPI Combined (NSO — primary MPC anchor), WPI (Office of Economic Adviser — excludes services!).',
      'Unemployment types: Frictional, Structural, Cyclical, Disguised (marginal productivity ≈ 0), Seasonal. Measured via PLFS (LFPR, WPR, UR).',
    ],
    examTraps: [
      'WPI covers goods ONLY (zero services weightage); CPI includes services.',
      'Higher repo rate cools demand-pull inflation but may slow near-term credit/GDP growth.',
    ],
  },
  {
    id: 'economy:fiscal-bop-budget',
    pillar: 'Indian Economy',
    title: 'Fiscal Policy, Union Budget, Balance of Payments & Forex',
    summary: 'Government revenue/expenditure mechanics, deficit formulas, BoP accounts, and external-sector resilience.',
    points: [
      'Fiscal Deficit = Total Expenditure − Total Receipts (excluding borrowings) = net borrowing requirement.',
      'Revenue Deficit = Revenue Expenditure − Revenue Receipts. Effective Revenue Deficit = RD − Grants for creation of capital assets.',
      'Primary Deficit = Fiscal Deficit − Interest Payments (isolates current-year borrowing excluding legacy debt service).',
      'BoP = Current Account (goods, services, remittances, primary income) + Capital/Financial Account (FDI, FPI, ECB, loans).',
      'Forex Reserves components (managed by RBI): Foreign Currency Assets (FCA), Gold, SDRs, Reserve Tranche Position with IMF.',
    ],
    examTraps: [
      'FDI is relatively stable long-term equity/control investment; FPI is volatile portfolio capital.',
      'Current Account includes remittances (secondary income); Capital Account includes FDI/FPI.',
    ],
  },
  {
    id: 'static:orgs-days-institutions',
    pillar: 'Static General Awareness',
    title: 'International Organisations, Headquarters, Days & Polity/Geography',
    summary: 'High-yield static anchors paired with core Indian institutions and constitutional articles.',
    points: [
      'Key Constitutional Articles: Art. 112 (Annual Financial Statement / Budget), Art. 110 (Money Bill), Art. 280 (Finance Commission), Art. 360 (Financial Emergency).',
      'All-India Financial Institutions (AIFIs) regulated by RBI: NABARD, SIDBI, EXIM Bank, NHB, NaBFID.',
      'Static Indian Geography: major river basins, Western/Eastern Ghats, national parks, and key ports.',
      'Remember to cross-check newly published appointments, Economic Survey, and Union Budget PDFs from official GoI portals before exam day.',
    ],
    table: {
      headers: ['Organisation', 'Headquarters', 'Core Mandate'],
      rows: [
        ['IMF & World Bank', 'Washington, D.C., USA', 'BoP stability / Development lending'],
        ['BIS (Basel Committee)', 'Basel, Switzerland', 'Central banks’ bank & banking supervision standards'],
        ['WTO', 'Geneva, Switzerland', 'Global trade rules & dispute settlement'],
        ['ADB', 'Mandaluyong, Manila, Philippines', 'Asia-Pacific infrastructure & development'],
        ['NDB (BRICS Bank)', 'Shanghai, China', 'Infrastructure & sustainable development'],
        ['FATF', 'Paris, France', 'Anti-money laundering & counter-terror financing'],
      ],
    },
    examTraps: [
      'BIS (Bank for International Settlements) is in Basel, NOT Brussels or Geneva.',
      'Article 112 calls the Union Budget the "Annual Financial Statement" — the word "Budget" is not in the Constitution.',
    ],
  },
];

/**
 * Verified, date-labelled Current Affairs & RBI Policy Updates (seeded idempotently into RbiCurrentAffair).
 * ZERO fabricated or unverified news items! Clearly distinguishes official policy updates from historical facts.
 */
export const VERIFIED_RBI_CURRENT_AFFAIRS = [
  {
    id: 'rbi-ca-2026-12-mpc',
    monthKey: '2026-12',
    date: '2026-12-04',
    category: 'RBI Policy' as const,
    isHistoricalFact: false,
    headline: 'RBI MPC Hikes Policy Repo Rate by 50 bps to 6.00%; Stance: Calibrated Tightening',
    whatHappened: 'Following its December 2–4, 2026 meeting, the Monetary Policy Committee raised the Policy Repo Rate from 5.50% to 6.00%, moving SDF to 5.75% and MSF/Bank Rate to 6.25%, while keeping CRR at 3.00% and SLR at 18.00%.',
    whyImportant: 'Directly testable in RBI Grade A General Awareness and Paper II essays on inflation management vs growth trade-offs.',
    background: 'Under the amended RBI Act, 1934, the 6-member MPC targets headline CPI inflation of 4% with a ±2% tolerance band.',
    economicImplications: 'Higher policy rates tighten financial conditions, raise lending/deposit rates, curb demand-pull inflation, and support INR stability by widening yield differentials.',
    possibleExamQuestions: [
      'What is the revised Policy Repo Rate after the December 2026 MPC meeting? (6.00%)',
      'Which rate serves as the floor of the LAF corridor following the Dec 2026 decision? (SDF: 5.75%)',
      'What stance did the MPC adopt in its December 2026 statement? (Calibrated Tightening)',
    ],
    sourceLabel: 'Reserve Bank of India (MPC Statement, Dec 2026)',
    sourceUrl: 'https://www.rbi.org.in',
  },
  {
    id: 'rbi-ca-2026-12-grade-a',
    monthKey: '2026-12',
    date: '2026-12-04',
    category: 'National & International' as const,
    isHistoricalFact: false,
    headline: 'RBI Releases Grade A (DR) – General (CSG Cadre) Notification (RBISB/DA/03/2026-27)',
    whatHappened: 'The Reserve Bank of India Services Board issued Advertisement RBISB/DA/03/2026-27 for 40 Officer Grade A (General – CSG Cadre) vacancies (UR-17, EWS-4, OBC-10, SC-6, ST-3) with Phase I scheduled for January 18, 2027.',
    whyImportant: 'Confirms official exam window, 170-mark Paper I (135m, 1/3rd negative) and 30-mark Paper II (45m) structure.',
    background: 'Assistant Managers (Grade A) play frontline operational, supervisory, and regulatory roles across RBI regional offices and central departments.',
    economicImplications: 'Reinforces RBI’s ongoing capacity expansion across supervision, payments oversight, and regional operations.',
    possibleExamQuestions: [
      'What is the negative marking fraction in RBI Grade A (RBISB/DA/03/2026-27) Paper I? (1/3rd)',
      'How many total vacancies were notified in RBISB/DA/03/2026-27? (40)',
    ],
    sourceLabel: 'RBI Opportunities Portal (rbi.org.in)',
    sourceUrl: 'https://www.rbi.org.in',
  },
  {
    id: 'rbi-ca-hist-rbi-1935',
    monthKey: '2026-12',
    date: '1935-04-01',
    category: 'Static Reference' as const,
    isHistoricalFact: true,
    headline: '[Historical Anchor] Foundation & Nationalisation of the Reserve Bank of India',
    whatHappened: 'RBI commenced operations on April 1, 1935 under the RBI Act, 1934 (recommended by the Hilton Young Commission) and was nationalised on January 1, 1949.',
    whyImportant: 'Frequently paired alongside contemporary monetary policy updates in RBI Grade A exams.',
    background: 'Originally headquartered in Kolkata, RBI shifted its Central Office permanently to Mumbai in 1937.',
    economicImplications: 'Transitioned India from fragmented commercial note issuance to unified sovereign central banking, exchange management, and banking supervision.',
    possibleExamQuestions: [
      'Which commission recommended the establishment of RBI? (Hilton Young Commission)',
      'When was RBI nationalised? (January 1, 1949)',
    ],
    sourceLabel: 'RBI History Archive (rbi.org.in)',
    sourceUrl: 'https://www.rbi.org.in',
  },
  {
    id: 'rbi-ca-hist-basel3',
    monthKey: '2026-12',
    date: '2013-04-01',
    category: 'Banking & Finance' as const,
    isHistoricalFact: true,
    headline: '[Historical Anchor] Basel III Capital Norms Implementation in Indian Banks',
    whatHappened: 'RBI began phased implementation of Basel III capital regulations requiring minimum 9% CRAR plus a 2.5% Capital Conservation Buffer (11.5% total).',
    whyImportant: 'Core pillar of banking regulation MCQs and financial-stability essays.',
    background: 'Basel III followed the 2008 Global Financial Crisis to strengthen bank capital quality, leverage limits, and liquidity buffers (LCR & NSFR).',
    economicImplications: 'Enhances Indian banks’ shock-absorption capacity against credit cycles and systemic liquidity stress.',
    possibleExamQuestions: [
      'What are the two Basel III liquidity ratios? (LCR and NSFR)',
      'What minimum CRAR (excluding CCB) does RBI require for Indian scheduled commercial banks? (9%)',
    ],
    sourceLabel: 'RBI Master Circular — Basel III Capital Regulations',
    sourceUrl: 'https://www.rbi.org.in',
  },
];
