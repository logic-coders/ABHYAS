import { RbiStudyTopicGuide } from '@/lib/types/rbi';

/**
 * Self-contained Quantitative Aptitude Learning Repository for RBI Grade A – General (50 Qs in Paper I).
 * Covers ALL 21 topics with formulas, step-by-step solved numericals, shortcuts + limitations,
 * common calculation mistakes, and graded practice exercises.
 */
export const RBI_QA_GUIDES: RbiStudyTopicGuide[] = [
  {
    slug: 'qa:number-system',
    subjectCode: 'QA',
    topic: 'Number System',
    overview: 'Core divisibility, remainders, unit digits, factors, HCF/LCM, and prime factorization rules underpinning fast arithmetic.',
    conceptsAndFormulas: [
      'Divisibility: 3/9 (sum of digits), 4 (last 2 digits), 8 (last 3 digits), 11 (|sum odd pos − sum even pos| divisible by 11), 6 (2 & 3).',
      'Prime factorization N = p^a · q^b · r^c ⇒ Total factors = (a+1)(b+1)(c+1); Sum of factors = Π (p^(a+1) − 1)/(p − 1).',
      'HCF(a,b) × LCM(a,b) = a × b (valid ONLY for 2 numbers, NOT 3!).',
      'Remainder theorem: (A × B) mod m = ((A mod m)(B mod m)) mod m; negative remainder r ≡ r + m.',
      'Cyclicity of unit digits: 2,3,7,8 repeat every 4; 4,9 repeat every 2; 0,1,5,6 always stay same.',
    ],
    solvedExamples: [
      {
        title: 'Unit digit & factor count',
        problem: 'Find the unit digit of 347^53 and total positive factors of 360.',
        steps: [
          'Unit digit of 347^53 depends on 7^(53 mod 4). Since 53 mod 4 = 1, 7^1 = 7.',
          'Factorize 360 = 2^3 × 3^2 × 5^1.',
          'Total factors = (3+1)(2+1)(1+1) = 4 × 3 × 2 = 24.',
        ],
        answer: 'Unit digit = 7; Total factors = 24',
      },
    ],
    shortcuts: [
      { technique: 'Split power mod 4 for unit digits (use 4 when remainder is 0).', limitation: 'Only applies to base digits 2, 3, 7, 8; never plug exponent 0 directly.' },
    ],
    commonTraps: [
      'Applying HCF × LCM = Product to 3 numbers.',
      'Counting 1 as prime (1 is neither prime nor composite; 2 is the only even prime).',
    ],
    gradedExercises: [
      { level: 'easy', question: 'Find remainder when 17 × 23 is divided by 5.', hint: 'Multiply individual remainders.', answer: '(2 × 3) mod 5 = 1' },
      { level: 'medium', question: 'Find the smallest digit * so 54*27 is divisible by 11.', hint: '(5+*+7) − (4+2) divisible by 11.', answer: '6+* = 11 ⇒ * = 5' },
      { level: 'hard', question: 'How many trailing zeros are in 100!?', hint: 'Count powers of 5: ⌊100/5⌋ + ⌊100/25⌋.', answer: '20 + 4 = 24' },
    ],
  },
  {
    slug: 'qa:simplification-and-approximation',
    subjectCode: 'QA',
    topic: 'Simplification and Approximation',
    overview: 'BODMAS order, fraction-to-percentage benchmarks, squares/cubes, and safe rounding strategies for speed accuracy.',
    conceptsAndFormulas: [
      'VBODMAS: Vinculum → Brackets → Of → Division → Multiplication → Addition → Subtraction.',
      'Key reciprocals: 1/6 = 16.67%, 1/7 = 14.28%, 1/8 = 12.5%, 1/9 = 11.11%, 1/11 = 9.09%, 1/12 = 8.33%, 1/16 = 6.25%.',
      'Digital sum check: sum of digits mod 9 of LHS equals sum mod 9 of RHS (useful to reject wrong options fast).',
      '(a+b)² − (a−b)² = 4ab; (a+b)² + (a−b)² = 2(a²+b²); a² − b² = (a−b)(a+b).',
    ],
    solvedExamples: [
      {
        title: 'Approximation with safe rounding',
        problem: 'Estimate 24.98% of 399.7 + √(624.8) − 11.96².',
        steps: [
          '25% of 400 = 100.',
          '√625 = 25; 12² = 144.',
          '100 + 25 − 144 = −19.',
        ],
        answer: '≈ −19',
      },
    ],
    shortcuts: [
      { technique: 'Square numbers ending in 5: n5² = n(n+1) followed by 25.', limitation: 'Exact only for integers ending in 5.' },
    ],
    commonTraps: [
      'Rounding both numerator up and denominator down in fractions, doubling the error.',
      'Executing Multiplication before "Of" or violating left-to-right order for ÷ and ×.',
    ],
    gradedExercises: [
      { level: 'easy', question: 'Compute 12.5% of 640 + 33.33% of 270.', hint: '1/8 and 1/3.', answer: '80 + 90 = 170' },
      { level: 'medium', question: 'Approximate 47.9% of 750.2 + 18.02².', hint: '0.48×750 + 324.', answer: '360 + 324 = 684' },
      { level: 'hard', question: 'Simplify (35² − 15²) ÷ (25 × 4).', hint: 'Use a² − b².', answer: '(20 × 50) / 100 = 10' },
    ],
  },
  {
    slug: 'qa:percentage',
    subjectCode: 'QA',
    topic: 'Percentage',
    overview: 'Base-change reasoning, successive percent changes, population/depreciation formulas, and election/venn problems.',
    conceptsAndFormulas: [
      'Successive change of +a% and +b%: net % = a + b + (ab)/100.',
      'If A is x% more than B, B is [x/(100+x)] × 100% less than A.',
      'Price × Consumption = Expenditure (constant exp ⇒ price +r% needs consumption −r/(100+r)).',
      'Multiplier method: +12.5% = ×9/8, −20% = ×4/5, +16.67% = ×7/6.',
    ],
    solvedExamples: [
      {
        title: 'Successive discount vs single change',
        problem: 'A stock price falls 20% in Month 1 and rises 25% in Month 2. Find net % change.',
        steps: ['Using multiplier: 0.80 × 1.25 = 1.00.', 'Or formula: −20 + 25 + (−20×25)/100 = 5 − 5 = 0%.'],
        answer: '0% (No net change)',
      },
    ],
    shortcuts: [
      { technique: 'Fraction multiplier chain eliminates intermediate decimal rounding.', limitation: 'Not clean for prime percentages like 13% or 17% (use a+b+ab/100).' },
    ],
    commonTraps: [
      'Adding +20% and −20% and assuming net change is 0% (actual is −4%).',
      'Mixing up the denominator base ("more than B" divides by B, not A).',
    ],
    gradedExercises: [
      { level: 'easy', question: 'If A is 25% more than B, what % less is B than A?', hint: '25 / 125.', answer: '20%' },
      { level: 'medium', question: 'Sugar rises 20%; find % cut in consumption to keep budget unchanged.', hint: '20 / 120.', answer: '16.67%' },
      { level: 'hard', question: 'Population grows 10%, falls 10%, grows 20% in 3 years. Net %?', hint: '1.1 × 0.9 × 1.2.', answer: '1.188 ⇒ +18.8%' },
    ],
  },
  {
    slug: 'qa:ratio-and-proportion',
    subjectCode: 'QA',
    topic: 'Ratio and Proportion',
    overview: 'Combining ratios, continued proportion, k-method, income-expenditure-savings, and coin/distribution problems.',
    conceptsAndFormulas: [
      'If a:b and b:c given, scale b to LCM(b₁, b₂) to combine into a:b:c.',
      'Mean proportional of a, b = √(ab); Third proportional = b²/a; Fourth = bc/a.',
      'Cross-multiplication for (a + x)/(b + x) = c/d when ratios shift by constant delta.',
    ],
    solvedExamples: [
      {
        title: 'Income-Expenditure-Savings',
        problem: 'Incomes of A:B = 5:4, Expenditures = 3:2, both save ₹1,600. Find A’s income.',
        steps: [
          'Difference in parts: (5−3) = 2 and (4−2) = 2 ⇒ equal gap of 2 parts = ₹1,600.',
          '1 part = ₹800 ⇒ A’s income = 5 × 800 = ₹4,000.',
        ],
        answer: '₹4,000',
      },
    ],
    shortcuts: [
      { technique: 'Equalize gap between ratio terms before equating to constant savings.', limitation: 'Only works when both people save/change by the exact same amount.' },
    ],
    commonTraps: [
      'Directly adding ratios of different total bases without normalizing to the same scale.',
    ],
    gradedExercises: [
      { level: 'easy', question: 'If A:B = 2:3 and B:C = 4:5, find A:B:C.', hint: 'Scale B to 12.', answer: '8:12:15' },
      { level: 'medium', question: 'Find mean proportional between 9 and 16.', hint: '√(9×16).', answer: '12' },
      { level: 'hard', question: 'Bag has ₹1, 50p, 25p coins in ratio 2:3:4 totaling ₹180. Count 50p coins.', hint: '2(1)+3(0.5)+4(0.25)=4.5x=180.', answer: 'x=40 ⇒ 120 coins' },
    ],
  },
  {
    slug: 'qa:average',
    subjectCode: 'QA',
    topic: 'Average',
    overview: 'Weighted averages, assumed-mean deviation method, replacement effects, and arithmetic progression averages.',
    conceptsAndFormulas: [
      'Average = Sum / Count; Weighted avg = Σ(w_i · x_i) / Σw_i.',
      'Replacement: New value = Replaced value + Count × (change in average).',
      'For any AP (consecutive integers/even/odd), Average = (First + Last) / 2 = Median.',
    ],
    solvedExamples: [
      {
        title: 'Replacement method',
        problem: 'Average age of 8 officers rises by 1.5 years when a 28-year-old is replaced. Find new officer’s age.',
        steps: ['Total increase = 8 × 1.5 = 12 years.', 'New age = 28 + 12 = 40 years.'],
        answer: '40 years',
      },
    ],
    shortcuts: [
      { technique: 'Deviation from assumed mean (x_avg = A + Σ(x_i − A)/n).', limitation: 'Check signs carefully when deviations mix positive & negative.' },
    ],
    commonTraps: [
      'Averaging two speeds directly instead of harmonic mean 2xy/(x+y) for equal distances.',
    ],
    gradedExercises: [
      { level: 'easy', question: 'Average of first 25 natural numbers?', hint: '(1+25)/2.', answer: '13' },
      { level: 'medium', question: 'Avg of 10 numbers is 45; one entry 56 was misread as 36. True avg?', hint: '+20 / 10.', answer: '47' },
      { level: 'hard', question: 'Batting avg rises from 42 to 44 after scoring 92 in latest inning. Total innings now?', hint: '42(n−1)+92=44n.', answer: '25 innings' },
    ],
  },
  {
    slug: 'qa:profit-and-loss',
    subjectCode: 'QA',
    topic: 'Profit and Loss',
    overview: 'CP, SP, MP, discount chains, dishonest dealer false-weight formulas, and equal-SP profit/loss traps.',
    conceptsAndFormulas: [
      'Profit% = (SP − CP)/CP × 100; Discount% = (MP − SP)/MP × 100.',
      'Relation: MP/CP = (100 + P%) / (100 − D%).',
      'Same SP with +x% profit & −x% loss ⇒ ALWAYS net loss = (x²/100)%.',
      'False weight: Gain% = (True weight − Used weight) / Used weight × 100.',
    ],
    solvedExamples: [
      {
        title: 'MP/CP Golden Ratio',
        problem: 'After 20% discount, a seller still earns 20% profit. What % above CP is MP?',
        steps: ['MP/CP = (100+20)/(100−20) = 120/80 = 1.5.', 'Markup = (1.5 − 1) × 100 = 50%.'],
        answer: '50% above CP',
      },
    ],
    shortcuts: [
      { technique: 'MP/CP = (100 + P)/(100 − D) solves markup-discount problems in 1 line.', limitation: 'Applies only to single discount D% (combine successive discounts first).' },
    ],
    commonTraps: [
      'Computing profit % on SP instead of CP (unless explicitly stated).',
      'Dividing false-weight gain by true weight instead of used weight.',
    ],
    gradedExercises: [
      { level: 'easy', question: 'CP = ₹400, Profit = 15%. Find SP.', hint: '400 × 1.15.', answer: '₹460' },
      { level: 'medium', question: 'Two items sold at ₹990 each (+10%, −10%). Net %?', hint: 'x²/100 loss.', answer: '1% loss' },
      { level: 'hard', question: 'Dealer uses 800g instead of 1kg at CP. Profit%?', hint: '200 / 800.', answer: '25%' },
    ],
  },
  {
    slug: 'qa:simple-and-compound-interest',
    subjectCode: 'QA',
    topic: 'Simple and Compound Interest',
    overview: 'SI/CI growth, effective annual rate, half-yearly/quarterly compounding, CI−SI differences, and installments.',
    conceptsAndFormulas: [
      'SI = P·R·T / 100; CI Amount = P(1 + R/100)^T.',
      'For 2 years: CI − SI = P·(R/100)².',
      'For 3 years: CI − SI = P·(R/100)²·(3 + R/100).',
      'Half-yearly: rate R/2, time 2T; Quarterly: rate R/4, time 4T.',
    ],
    solvedExamples: [
      {
        title: '2-year CI−SI difference',
        problem: 'CI − SI on a sum for 2 years at 8% p.a. is ₹128. Find principal.',
        steps: ['P × (8/100)² = 128 ⇒ P × 64/10000 = 128.', 'P = 128 × 10000 / 64 = ₹20,000.'],
        answer: '₹20,000',
      },
    ],
    shortcuts: [
      { technique: 'Effective 2-year CI% = 2R + R²/100.', limitation: 'Use exact tree/multiplier method for fractional periods like 1.5 or 2.5 years.' },
    ],
    commonTraps: [
      'Forgetting to halve the annual rate when doubling compounding periods.',
    ],
    gradedExercises: [
      { level: 'easy', question: 'Find SI on ₹5,000 at 6% p.a. for 3 years.', hint: 'PRT/100.', answer: '₹900' },
      { level: 'medium', question: 'Effective CI rate for 2 years at 10% p.a.?', hint: '10+10+1.', answer: '21%' },
      { level: 'hard', question: 'At 10% CI, in how many years does ₹1,000 become ₹1,331?', hint: '(1.1)^n = 1.331.', answer: '3 years' },
    ],
  },
  {
    slug: 'qa:time-and-work',
    subjectCode: 'QA',
    topic: 'Time and Work',
    overview: 'LCM total-work method, efficiency ratios, alternate-day cycles, leaving/joining workers, and MDH/W chain rule.',
    conceptsAndFormulas: [
      'Take Total Work = LCM of individual days; Efficiency = Work / Days.',
      'Chain rule: (M₁ · D₁ · H₁) / W₁ = (M₂ · D₂ · H₂) / W₂.',
      'Wages split strictly in proportion to actual work done (not just days stayed).',
    ],
    solvedExamples: [
      {
        title: 'Leaving before completion',
        problem: 'A finishes in 12 days, B in 18 days. A leaves 3 days before end. Total time?',
        steps: [
          'Total work = LCM(12,18) = 36 units. A=3/day, B=2/day.',
          'Add A’s 3 absent days (9 units) ⇒ pretend both work till end: (36+9)/(3+2) = 45/5 = 9 days.',
        ],
        answer: '9 days',
      },
    ],
    shortcuts: [
      { technique: 'Add absent worker’s work when someone leaves X days BEFORE completion.', limitation: 'Only works when leaving relative to the end, not X days after the start.' },
    ],
    commonTraps: [
      'Averaging days instead of adding daily rates (1/A + 1/B).',
    ],
    gradedExercises: [
      { level: 'easy', question: 'A in 10d, B in 15d. Together?', hint: 'LCM 30.', answer: '6 days' },
      { level: 'medium', question: '12 men do work in 16 days. How many men for 8 days?', hint: 'M₁D₁ = M₂D₂.', answer: '24 men' },
      { level: 'hard', question: 'A (12d) & B (16d) work alternate days starting A. Total days?', hint: '2d = 7 units of 48.', answer: '13 3/4 days' },
    ],
  },
  {
    slug: 'qa:pipes-and-cisterns',
    subjectCode: 'QA',
    topic: 'Pipes and Cisterns',
    overview: 'Inlet (+ efficiency) and outlet/leak (− efficiency) tanks, alternate opening traps, and emptying times.',
    conceptsAndFormulas: [
      'Outlet pipes carry negative efficiency; net rate = Σ(inlets) − Σ(outlets).',
      'If A fills in x hrs and leak empties full tank in y hrs (y > x), net fill time = xy/(y−x).',
    ],
    solvedExamples: [
      {
        title: 'Fill with leak',
        problem: 'Pipe fills tank in 6 hrs; with a leak it takes 8 hrs. Leak alone empties full tank in?',
        steps: ['Capacity = LCM(6,8) = 24. Pipe=+4/hr, Pipe+Leak=+3/hr ⇒ Leak = −1/hr.', 'Empty time = 24/1 = 24 hrs.'],
        answer: '24 hours',
      },
    ],
    shortcuts: [
      { technique: 'LCM capacity with signed rates avoids fractions.', limitation: 'Watch final positive fill cycle in alternate inlet/outlet problems (stop once full!).' },
    ],
    commonTraps: [
      'Not stopping at the exact hour the tank becomes full in alternating fill/drain problems.',
    ],
    gradedExercises: [
      { level: 'easy', question: 'A fills 12h, B empties 24h. Open together?', hint: '2 − 1 = 1.', answer: '24 hours' },
      { level: 'medium', question: 'A(10h), B(15h) fill; C(30h) empties. All open?', hint: 'LCM 30.', answer: '7.5 hours' },
      { level: 'hard', question: 'A(+4), B(−3) alternate 1h each on 20-unit tank. Hours to fill?', hint: 'After 32h = 16 units; 33rd hr hits 20!', answer: '33 hours' },
    ],
  },
  {
    slug: 'qa:time-speed-and-distance',
    subjectCode: 'QA',
    topic: 'Time, Speed and Distance',
    overview: 'Unit conversions, relative speed, train length crossing problems, average speed, and races.',
    conceptsAndFormulas: [
      'D = S × T; km/h × 5/18 = m/s; m/s × 18/5 = km/h.',
      'Relative speed: opposite direction = S₁ + S₂; same direction = |S₁ − S₂|.',
      'Equal distance avg speed = 2S₁S₂ / (S₁ + S₂); late/early diff: D = (S₁S₂/|S₁−S₂|) × ΔT.',
      'Train crossing platform: distance = L_train + L_platform.',
    ],
    solvedExamples: [
      {
        title: 'Late/Early office commute',
        problem: 'At 4 km/h a person is 10 min late; at 5 km/h is 5 min early. Find distance.',
        steps: ['ΔT = 15 min = 1/4 hr.', 'D = (4×5)/(5−4) × 1/4 = 20/4 = 5 km.'],
        answer: '5 km',
      },
    ],
    shortcuts: [
      { technique: 'Constant distance ⇒ speed ratio is inverse of time ratio.', limitation: 'Applies only when exact same distance is traveled in both scenarios.' },
    ],
    commonTraps: [
      'Mixing km/h with seconds or meters without converting via 5/18.',
    ],
    gradedExercises: [
      { level: 'easy', question: 'Convert 72 km/h to m/s.', hint: '72 × 5/18.', answer: '20 m/s' },
      { level: 'medium', question: '150m train at 54 km/h crosses pole in?', hint: '150 / 15.', answer: '10 seconds' },
      { level: 'hard', question: 'Two trains 120m & 180m run opposite at 40 & 50 km/h. Cross time?', hint: '300 / 25.', answer: '12 seconds' },
    ],
  },
  {
    slug: 'qa:boats-and-streams',
    subjectCode: 'QA',
    topic: 'Boats and Streams',
    overview: 'Downstream/upstream speeds, recovering still-water boat speed & stream rate, and round-trip equations.',
    conceptsAndFormulas: [
      'Downstream D = B + S; Upstream U = B − S.',
      'Boat speed B = (D + U) / 2; Stream speed S = (D − U) / 2.',
    ],
    solvedExamples: [
      {
        title: 'Round trip',
        problem: 'Boat goes 24 km downstream in 2h and returns in 3h. Find boat & stream speed.',
        steps: ['D = 12 km/h, U = 8 km/h.', 'B = (12+8)/2 = 10 km/h; S = (12−8)/2 = 2 km/h.'],
        answer: 'B = 10 km/h, S = 2 km/h',
      },
    ],
    shortcuts: [
      { technique: 'If t_up : t_down = m : n for same distance, B : S = (m+n) : (m−n).', limitation: 'Valid only when downstream and upstream distances match.' },
    ],
    commonTraps: [
      'Swapping B and S subtraction signs when U > B (impossible for real upstream motion).',
    ],
    gradedExercises: [
      { level: 'easy', question: 'B = 14, S = 4. Find upstream speed.', hint: 'B − S.', answer: '10 km/h' },
      { level: 'medium', question: 'D = 18 km/h, U = 10 km/h. Stream speed?', hint: '(18−10)/2.', answer: '4 km/h' },
      { level: 'hard', question: 'Time upstream is double downstream; S = 3 km/h. Find B.', hint: 'B/S = 3/1.', answer: '9 km/h' },
    ],
  },
  {
    slug: 'qa:mixture-and-alligation',
    subjectCode: 'QA',
    topic: 'Mixture and Alligation',
    overview: 'Alligation cross diagram for mixing two prices/concentrations and repeated replacement dilution formula.',
    conceptsAndFormulas: [
      'Alligation ratio (cheaper : dearer) = (d − m) : (m − c), where c < m < d.',
      'Repeated replacement (n times, draw x from V): Remaining pure = V × (1 − x/V)^n.',
    ],
    diagram: '  Cheaper (c)      Dearer (d)\n       \\            /\n         Mean (m)\n       /            \\\n   (d − m)   :    (m − c)',
    solvedExamples: [
      {
        title: 'Milk replacement',
        problem: 'From 50L pure milk, 5L is replaced by water twice. Milk left?',
        steps: ['50 × (1 − 5/50)² = 50 × (0.9)² = 50 × 0.81 = 40.5L.'],
        answer: '40.5 litres',
      },
    ],
    shortcuts: [
      { technique: 'Alligation applies to averages, SI rates, profit%, concentrations, and speeds (time-weighted).', limitation: 'The ratio obtained is always in terms of the denominator unit of the mean (e.g., time for speed, CP for profit%).' },
    ],
    commonTraps: [
      'Applying alligation ratio to quantity instead of time when blending speeds.',
    ],
    gradedExercises: [
      { level: 'easy', question: 'Mix ₹30/kg and ₹45/kg rice for ₹35/kg. Ratio?', hint: '10:5.', answer: '2:1' },
      { level: 'medium', question: 'Pure milk (40L) replaced with 4L water twice. Remaining?', hint: '40×0.81.', answer: '32.4 L' },
      { level: 'hard', question: 'Add water to 60L of 20% acid to make it 15%. Water added?', hint: 'Pure acid = 12L = 15% of T ⇒ T=80L.', answer: '20 L' },
    ],
  },
  {
    slug: 'qa:partnership',
    subjectCode: 'QA',
    topic: 'Partnership',
    overview: 'Simple vs compound partnerships, capital × time weighting, and working-partner salary deductions.',
    conceptsAndFormulas: [
      'Profit share ratio = Σ (Capital_i × Duration_i) across periods.',
      'Working partner salary/commission is deducted from gross profit BEFORE ratio split.',
    ],
    solvedExamples: [
      {
        title: 'Mid-year joining',
        problem: 'A invests ₹20,000 for 12m, B invests ₹30,000 for 8m. Profit ₹48,000. B’s share?',
        steps: ['A:B = (20×12):(30×8) = 240:240 = 1:1.', 'B’s share = ₹24,000.'],
        answer: '₹24,000',
      },
    ],
    shortcuts: [
      { technique: 'Cancel common zeros & month GCDs before multiplying.', limitation: 'Keep every duration in the same unit (months or years).' },
    ],
    commonTraps: [
      'Forgetting to add capital change for only the REMAINING months of the year.',
    ],
    gradedExercises: [
      { level: 'easy', question: 'Ratio 3:5, profit ₹4,000. Larger share?', hint: '5/8 × 4000.', answer: '₹2,500' },
      { level: 'medium', question: 'A invests ₹4k for 12m, B ₹6k for 6m. Share ratio?', hint: '48:36.', answer: '4:3' },
      { level: 'hard', question: 'Active partner takes 10% of ₹10,000; rest split 2:1. Active share?', hint: '1000 + 6000.', answer: '₹7,000' },
    ],
  },
  {
    slug: 'qa:ages',
    subjectCode: 'QA',
    topic: 'Ages',
    overview: 'Constant age-difference invariant, ratio-shift balancing, and linear equations across past/present/future.',
    conceptsAndFormulas: [
      'The difference between two people’s ages NEVER changes over time.',
      'Scale both ratio pairs so their internal differences match before equating delta to years elapsed.',
    ],
    solvedExamples: [
      {
        title: 'Ratio shift method',
        problem: 'A:B = 3:4 today; after 5 years A:B = 4:5. Find A’s present age.',
        steps: ['Gap is 1 in both ratios; jump = +1 part = 5 years.', 'A = 3 × 5 = 15 years.'],
        answer: '15 years',
      },
    ],
    shortcuts: [
      { technique: 'Equal-difference scaling solves two-timepoint age ratios mentally.', limitation: 'For 3 people or quadratic products, write explicit present-age variables.' },
    ],
    commonTraps: [
      'Confusing "after 5 years" with "5 years ago" or answering past age when asked present age.',
    ],
    gradedExercises: [
      { level: 'easy', question: 'Sum 50, diff 10. Older age?', hint: '(50+10)/2.', answer: '30' },
      { level: 'medium', question: 'A:B=2:5; in 6y 1:2. Present A?', hint: '2:5 vs 3:6 ⇒ +1=6.', answer: '12 years' },
      { level: 'hard', question: 'Father is 3× son; 10y ago was 5×. Son now?', hint: '3x−10=5(x−10).', answer: '20 years' },
    ],
  },
  {
    slug: 'qa:permutation-and-combination',
    subjectCode: 'QA',
    topic: 'Permutation and Combination',
    overview: 'Fundamental counting principle, arrangements vs selections, repeats, circular seating, and restriction grouping.',
    conceptsAndFormulas: [
      'nPr = n!/(n−r)! (order matters); nCr = n!/[r!(n−r)!] (order does NOT matter).',
      'Arrangements with identical objects: n! / (p! q! r!).',
      'Circular permutations of n distinct items = (n−1)!; necklaces = (n−1)!/2.',
      '"At least one" = Total − None.',
    ],
    solvedExamples: [
      {
        title: 'Vowels together',
        problem: 'Ways to arrange letters of BANKER with vowels always together?',
        steps: ['Bundle (A,E) as 1 block → 5 units: 5! = 120.', 'Internal vowel arrangements: 2! = 2.', 'Total = 120 × 2 = 240.'],
        answer: '240 ways',
      },
    ],
    shortcuts: [
      { technique: 'Gap method when items must NEVER be adjacent.', limitation: 'Place unrestricted items first; ensure slots match remaining gaps.' },
    ],
    commonTraps: [
      'Using permutation when forming committees (selection ⇒ nCr).',
    ],
    gradedExercises: [
      { level: 'easy', question: 'Evaluate 7C2.', hint: '7×6/2.', answer: '21' },
      { level: 'medium', question: 'Distinct arrangements of LEVEL?', hint: '5!/(2!2!).', answer: '30' },
      { level: 'hard', question: 'Committee of 3 from 4M, 3W with ≥1 woman?', hint: '7C3 − 4C3.', answer: '31' },
    ],
  },
  {
    slug: 'qa:probability',
    subjectCode: 'QA',
    topic: 'Probability',
    overview: 'Classical outcomes, complement rule, addition/multiplication theorems, conditional probability, and cards/dice/balls.',
    conceptsAndFormulas: [
      'P(E) = Favorable / Total; 0 ≤ P(E) ≤ 1; P(at least one) = 1 − P(none).',
      'P(A ∪ B) = P(A) + P(B) − P(A ∩ B).',
      'Independent events: P(A ∩ B) = P(A)·P(B).',
    ],
    solvedExamples: [
      {
        title: 'Two-ball draw',
        problem: 'Bag: 4 Red, 6 Blue. Draw 2 balls without replacement. P(both Red)?',
        steps: ['P = 4C2 / 10C2 = 6 / 45 = 2/15.'],
        answer: '2/15',
      },
    ],
    shortcuts: [
      { technique: 'Always test "1 − P(none)" for "at least one" phrasing.', limitation: 'Check replacement vs non-replacement before multiplying probabilities.' },
    ],
    commonTraps: [
      'Treating non-replacement draws as independent.',
    ],
    gradedExercises: [
      { level: 'easy', question: 'P(sum = 7) on two fair dice?', hint: '6/36.', answer: '1/6' },
      { level: 'medium', question: 'Draw 1 card from 52: P(king or heart)?', hint: '(4+13−1)/52.', answer: '4/13' },
      { level: 'hard', question: '3 coins tossed: P(at least 2 heads)?', hint: '4/8.', answer: '1/2' },
    ],
  },
  {
    slug: 'qa:sequence-and-series',
    subjectCode: 'QA',
    topic: 'Sequence and Series',
    overview: 'Arithmetic Progressions (AP), Geometric Progressions (GP), sum formulas, and AM–GM relations.',
    conceptsAndFormulas: [
      'AP: T_n = a + (n−1)d; S_n = n/2 [2a + (n−1)d] = n/2 (first + last).',
      'GP: T_n = a·r^(n−1); S_n = a(r^n − 1)/(r − 1); S_∞ = a/(1−r) for |r| < 1.',
      'Sum of first n naturals = n(n+1)/2; squares = n(n+1)(2n+1)/6; cubes = [n(n+1)/2]².',
    ],
    solvedExamples: [
      {
        title: 'AP sum',
        problem: 'Find sum of first 20 odd positive integers.',
        steps: ['Formula: sum of first n odd numbers = n².', '20² = 400.'],
        answer: '400',
      },
    ],
    shortcuts: [
      { technique: 'Choose AP 3 terms as (a−d, a, a+d) to cancel d immediately.', limitation: 'Use (a−3d, a−d, a+d, a+3d) for 4 terms.' },
    ],
    commonTraps: [
      'Using infinite GP sum when |r| ≥ 1.',
    ],
    gradedExercises: [
      { level: 'easy', question: '10th term of AP: 3, 7, 11, ...?', hint: '3 + 9×4.', answer: '39' },
      { level: 'medium', question: 'Sum of infinite GP: 8 + 4 + 2 + ...?', hint: '8/(1−0.5).', answer: '16' },
      { level: 'hard', question: 'Sum of cubes of 1..5?', hint: '15².', answer: '225' },
    ],
  },
  {
    slug: 'qa:quadratic-equations',
    subjectCode: 'QA',
    topic: 'Quadratic Equations',
    overview: 'Fast root-sign comparison for banking/RBI Quantity-I vs Quantity-II comparisons.',
    conceptsAndFormulas: [
      'For ax² + bx + c = 0: sum of roots = −b/a, product = c/a.',
      'Sign table (a>0): (+, +) → (−, −); (−, +) → (+, +); (+, −) → (−big, +small); (−, −) → (+big, −small).',
      'Always divide root factors by leading coefficient a when comparing x vs y.',
    ],
    solvedExamples: [
      {
        title: 'Sign-table shortcut',
        problem: 'Compare x² − 5x + 6 = 0 and y² + 7y + 12 = 0.',
        steps: ['x signs: (+, +) ⇒ x ∈ {2, 3}.', 'y signs: (−, −) ⇒ y ∈ {−3, −4}.', 'Clearly x > y.'],
        answer: 'x > y',
      },
    ],
    shortcuts: [
      { technique: 'When BOTH c terms are negative (constant < 0), relation is IMMEDIATELY "Cannot be determined (CND)".', limitation: 'Valid only for standard quadratic pair comparisons where each has one + and one − root.' },
    ],
    commonTraps: [
      'Forgetting the negative square root in x² = 25 (x = ±5), vs linear √25 = +5 only!',
    ],
    gradedExercises: [
      { level: 'easy', question: 'Compare x² = 16 and y = √16.', hint: 'x=±4, y=+4.', answer: 'x ≤ y' },
      { level: 'medium', question: 'Compare x²−9x+20=0 and y²−7y+12=0.', hint: '{4,5} vs {3,4}.', answer: 'x ≥ y' },
      { level: 'hard', question: 'Compare x²−x−6=0 and y²+y−12=0.', hint: 'Both c < 0.', answer: 'CND' },
    ],
  },
  {
    slug: 'qa:number-series',
    subjectCode: 'QA',
    topic: 'Number Series',
    overview: 'Missing and wrong-number patterns: differences, double differences, ×n ± k, squares/cubes, and alternating series.',
    conceptsAndFormulas: [
      'Slow growth ⇒ check first & second differences (AP, prime, square/cube gaps).',
      'Rapid growth ⇒ check multiplication pattern (×1.5, ×2+1, ×n+n²).',
      'Alternating up-down ⇒ split into odd-index & even-index sub-series.',
    ],
    solvedExamples: [
      {
        title: '×n + n pattern',
        problem: 'Find next: 3, 5, 13, 43, ?',
        steps: ['3×1+2=5; 5×2+3=13; 13×3+4=43.', 'Next: 43×4+5 = 177.'],
        answer: '177',
      },
    ],
    shortcuts: [
      { technique: 'Compute differences twice before hunting exotic formulas.', limitation: 'In wrong-number series, verify at least 3 consecutive clean transitions.' },
    ],
    commonTraps: [
      'Dropping decimal multipliers like ×0.5, ×1.5, ×2.5 when numbers first dip then surge.',
    ],
    gradedExercises: [
      { level: 'easy', question: '2, 6, 12, 20, 30, ?', hint: 'n(n+1).', answer: '42' },
      { level: 'medium', question: '10, 5, 5, 7.5, 15, ?', hint: '×0.5, ×1, ×1.5, ×2, ×2.5.', answer: '37.5' },
      { level: 'hard', question: 'Wrong term: 4, 5, 12, 39, 160, 800', hint: '×n+n.', answer: '800 (should be 805)' },
    ],
  },
  {
    slug: 'qa:data-interpretation',
    subjectCode: 'QA',
    topic: 'Data Interpretation',
    overview: 'Tables, bar/line/pie charts, radar/caselets, missing DI, and percentage-point vs percent-change accuracy.',
    conceptsAndFormulas: [
      'Pie chart: 1% = 3.6°; 10% = 36°; 25% = 90°.',
      'Percentage change = (New − Old) / Old × 100; Percentage-point change = New% − Old%.',
      'Always read units (lakhs vs crores, % vs absolute) and legend labels BEFORE computing.',
    ],
    solvedExamples: [
      {
        title: 'Pie degree conversion',
        problem: 'In a ₹500 Cr budget pie chart, Education covers 54°. Find amount.',
        steps: ['54° / 360° = 15%.', '15% of ₹500 Cr = ₹75 Cr.'],
        answer: '₹75 Cr',
      },
    ],
    shortcuts: [
      { technique: 'Compare ratios a/b vs c/d by cross-multiplying ad vs bc instead of dividing.', limitation: 'Exact comparison only works for positive denominators.' },
    ],
    commonTraps: [
      'Confusing "increase by 20 percentage points" with "increase by 20%".',
    ],
    gradedExercises: [
      { level: 'easy', question: 'Convert 72° in a pie chart to %.', hint: '72 / 3.6.', answer: '20%' },
      { level: 'medium', question: 'Revenue grows ₹250 Cr → ₹310 Cr. % growth?', hint: '60 / 250.', answer: '24%' },
      { level: 'hard', question: 'Compare 19/27 vs 23/32 without decimals.', hint: '19×32=608 vs 23×27=621.', answer: '23/32 is larger' },
    ],
  },
  {
    slug: 'qa:data-sufficiency',
    subjectCode: 'QA',
    topic: 'Data Sufficiency',
    overview: 'Evaluating whether Statement I alone, II alone, both together, either alone, or neither suffices — WITHOUT solving unnecessarily.',
    conceptsAndFormulas: [
      'A question asks for a UNIQUE numeric value (or definitive YES/NO). Two possible answers = NOT sufficient.',
      'Check Statement I independently, forget it completely, then check Statement II independently.',
      'Only combine I + II if NEITHER alone is sufficient.',
    ],
    solvedExamples: [
      {
        title: 'Uniqueness check',
        problem: 'Find x (integer). I: x² = 25. II: x > 0.',
        steps: ['I alone gives x = +5 or −5 (not unique).', 'II alone gives infinitely many values.', 'I + II together give unique x = 5.'],
        answer: 'Both I and II together are necessary',
      },
    ],
    shortcuts: [
      { technique: 'Never waste time computing final decimals once solvability (unique linear equation count) is proven.', limitation: 'Watch for dependent/identical equations or hidden sign constraints!' },
    ],
    commonTraps: [
      'Carrying facts from Statement I into Statement II mentally.',
      'Assuming a variable is positive integer when not stated.',
    ],
    gradedExercises: [
      { level: 'easy', question: 'Is x even? I: x is divisible by 4.', hint: 'Multiple of 4 ⇒ even.', answer: 'I alone sufficient' },
      { level: 'medium', question: 'Find a+b. I: 2a+2b=18. II: a−b=1.', hint: '2a+2b gives a+b directly.', answer: 'I alone sufficient' },
      { level: 'hard', question: 'Profit%? I: SP=1.2MP. II: MP=1.25CP.', hint: 'Need both ratios.', answer: 'Both I & II together' },
    ],
  },
];
