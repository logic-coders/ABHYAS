/* ─── Multi-Exam Architecture Types & Constants ─── */

export type ExamCode = 'TRE' | 'GATE' | 'SEBI' | 'RBI';

export const EXAM_CODES: ExamCode[] = ['TRE', 'GATE', 'SEBI', 'RBI'];

export function isValidExamCode(value: unknown): value is ExamCode {
  return typeof value === 'string' && (EXAM_CODES as string[]).includes(value);
}

export interface ExamMeta {
  code: ExamCode;
  name: string;
  fullName: string;
  tagline: string;
  description: string;
  icon: string;
  accentColor: string;
  status: 'ACTIVE' | 'COMING_SOON';
  dashboardPath: string;
  dailyQuizConfig: {
    questionCount: number;
    durationMinutes: number;
    mcqCount?: number;
    natCount?: number;
  };
}

export const EXAM_META: Record<ExamCode, ExamMeta> = {
  TRE: {
    code: 'TRE',
    name: 'TRE',
    fullName: 'BPSC TRE & STET',
    tagline: 'Teacher Recruitment Examination',
    description: 'Bilingual (Hindi & English) 80-question, 80-minute daily streak exams alternating between Music and General subjects, plus historical practice.',
    icon: '🏫',
    accentColor: '#8b5cf6',
    status: 'ACTIVE',
    dashboardPath: '/tre/dashboard',
    dailyQuizConfig: {
      questionCount: 80,
      durationMinutes: 80,
      mcqCount: 80,
      natCount: 0,
    },
  },
  GATE: {
    code: 'GATE',
    name: 'GATE',
    fullName: 'GATE CS/IT',
    tagline: 'Computer Science & Information Technology',
    description: 'Full-syllabus CS/IT preparation with 80-question, 80-minute daily streak exams, study materials, and historical practice.',
    icon: '💻',
    accentColor: '#3b82f6',
    status: 'ACTIVE',
    dashboardPath: '/gate/dashboard',
    dailyQuizConfig: {
      questionCount: 80,
      durationMinutes: 80,
      mcqCount: 64,
      natCount: 16,
    },
  },
  SEBI: {
    code: 'SEBI',
    name: 'SEBI',
    fullName: 'SEBI Grade A',
    tagline: 'Assistant Manager Preparation',
    description: 'Dedicated workspace for SEBI Grade A exam preparation. Content modules are being rolled out separately.',
    icon: '📈',
    accentColor: '#10b981',
    status: 'COMING_SOON',
    dashboardPath: '/sebi/dashboard',
    dailyQuizConfig: {
      questionCount: 50,
      durationMinutes: 50,
    },
  },
  RBI: {
    code: 'RBI',
    name: 'RBI',
    fullName: 'RBI Grade B',
    tagline: 'Officer Grade B Preparation',
    description: 'Dedicated workspace for RBI Grade B exam preparation. Content modules are being rolled out separately.',
    icon: '🏦',
    accentColor: '#f59e0b',
    status: 'COMING_SOON',
    dashboardPath: '/rbi/dashboard',
    dailyQuizConfig: {
      questionCount: 50,
      durationMinutes: 50,
    },
  },
};

export function getExamDashboardPath(code: ExamCode): string {
  return EXAM_META[code].dashboardPath;
}

/* ─── GATE CS/IT Syllabus Definition ─── */

export type GateDifficulty = 'easy' | 'medium' | 'hard';
export type GateQuestionType = 'MCQ' | 'NAT';

export interface SyllabusTopic {
  title: string;
  subtopics: string[];
  weightageHint?: string;
}

export interface StudyMaterialItem {
  id: string;
  title: string;
  type: 'notes' | 'formula' | 'reference' | 'checklist';
  summary: string;
  content: string;
}

export interface GateSubjectDefinition {
  code: string;
  name: string;
  shortName: string;
  slug: string;
  icon: string;
  color: string;
  order: number;
  targetDailyCount: number; // Must sum to exactly 80 across all 11 subjects
  targetNatCount: number;   // Must sum to 16 NATs across all 11 subjects
  description: string;
  syllabusTopics: SyllabusTopic[];
  studyMaterials: StudyMaterialItem[];
}

/**
 * Total daily questions: 7+8+6+7+10+9+7+6+8+6+6 = 80
 * Total NAT questions:   2+2+2+2+2+2+1+1+1+1+0 = 16 (and 64 MCQ)
 */
export const GATE_CS_SUBJECTS: GateSubjectDefinition[] = [
  {
    code: 'EM',
    name: 'Engineering Mathematics',
    shortName: 'Engg. Math',
    slug: 'engineering-mathematics',
    icon: '📐',
    color: '#6366f1',
    order: 1,
    targetDailyCount: 7,
    targetNatCount: 2,
    description: 'Linear Algebra, Calculus, and Probability & Statistics tailored for Computer Science.',
    syllabusTopics: [
      { title: 'Linear Algebra', subtopics: ['Matrices and determinants', 'Systems of linear equations', 'Eigenvalues and eigenvectors', 'LU decomposition', 'Rank and nullity'] },
      { title: 'Calculus', subtopics: ['Limits, continuity, and differentiability', 'Maxima and minima', 'Mean value theorem', 'Integration and definite integrals'] },
      { title: 'Probability and Statistics', subtopics: ['Random variables', 'Uniform, normal, exponential, Poisson, and binomial distributions', 'Mean, median, mode, standard deviation', 'Conditional probability and Bayes theorem'] },
    ],
    studyMaterials: [
      {
        id: 'em-notes-1',
        title: 'Eigenvalues, Rank & Linear Systems',
        type: 'notes',
        summary: 'Core properties frequently tested in 1-mark and 2-mark GATE problems.',
        content: 'For an n×n matrix A: (1) Sum of eigenvalues = trace(A). (2) Product of eigenvalues = det(A). (3) A is invertible iff 0 is not an eigenvalue iff rank(A) = n. (4) For symmetric real matrices, eigenvalues are real and eigenvectors for distinct eigenvalues are orthogonal. (5) Rank-Nullity theorem: rank(A) + nullity(A) = n (columns).',
      },
      {
        id: 'em-formula-1',
        title: 'Key Probability Distributions',
        type: 'formula',
        summary: 'Mean, variance, and PMF/PDF quick sheet.',
        content: '• Binomial(n,p): E[X] = np, Var(X) = np(1-p)\n• Poisson(λ): E[X] = λ, Var(X) = λ, P(X=k) = e^(-λ) λ^k / k!\n• Exponential(λ): E[X] = 1/λ, Var(X) = 1/λ², memoryless: P(X>s+t | X>s) = P(X>t)\n• Uniform(a,b): E[X] = (a+b)/2, Var(X) = (b-a)²/12\n• Bayes Theorem: P(A|B) = P(B|A)P(A) / P(B)',
      },
      {
        id: 'em-check-1',
        title: 'Revision Checklist',
        type: 'checklist',
        summary: 'High-yield items to verify before mock exams.',
        content: '✓ Check consistency conditions: rank(A) = rank([A|b])\n✓ Practice L’Hôpital rule & Rolle/Lagrange MVT edge cases\n✓ Verify E[X²] - (E[X])² variance computations without rounding errors\n✓ Review conditional expectation & total probability tree problems',
      },
    ],
  },
  {
    code: 'DM',
    name: 'Discrete Mathematics',
    shortName: 'Discrete Math',
    slug: 'discrete-mathematics',
    icon: '🔢',
    color: '#8b5cf6',
    order: 2,
    targetDailyCount: 8,
    targetNatCount: 2,
    description: 'Logic, Sets, Relations, Functions, Posets, Lattices, Groups, Graph Theory, and Combinatorics.',
    syllabusTopics: [
      { title: 'Propositional & First-Order Logic', subtopics: ['Truth tables & equivalences', 'Normal forms (CNF/DNF)', 'Predicates & quantifiers', 'Rules of inference'] },
      { title: 'Sets, Relations, Functions & Algebraic Structures', subtopics: ['Equivalence relations & partitions', 'Partial orders, Hasse diagrams, lattices', 'Monoids and groups', 'Countability'] },
      { title: 'Combinatorics', subtopics: ['Counting & pigeonhole principle', 'Inclusion-exclusion', 'Generating functions', 'Recurrence relations'] },
      { title: 'Graph Theory', subtopics: ['Connectivity & Euler/Hamilton paths', 'Planar graphs & Euler formula', 'Graph coloring & chromatic number', 'Matching & trees'] },
    ],
    studyMaterials: [
      {
        id: 'dm-notes-1',
        title: 'Graph Theory Essentials',
        type: 'notes',
        summary: 'Must-know theorems for connectivity, planarity, and coloring.',
        content: '• Handshaking Lemma: Σ deg(v) = 2|E|\n• Tree with n vertices: exactly n-1 edges, connected, acyclic\n• Connected planar graph: v - e + f = 2, and e ≤ 3v - 6 (triangle-free: e ≤ 2v - 4)\n• Every planar graph is 4-colorable; bipartite iff no odd-length cycle (2-colorable)\n• Euler circuit exists iff connected & all vertices have even degree',
      },
      {
        id: 'dm-formula-1',
        title: 'Counting & Relation Counts on n-element Set',
        type: 'formula',
        summary: 'Exact formulas frequently asked as NATs.',
        content: '• Total relations: 2^(n²)\n• Reflexive relations: 2^(n(n-1))\n• Symmetric relations: 2^(n(n+1)/2)\n• Antisymmetric relations: 2^n × 3^(n(n-1)/2)\n• Equivalence relations: Bell number B_n\n• Derangements D_n = n! Σ (-1)^k / k!\n• Surjections from m-set to n-set: Σ (-1)^k C(n,k)(n-k)^m',
      },
      {
        id: 'dm-ref-1',
        title: 'Logical Equivalences & Quantifier Negation',
        type: 'reference',
        summary: 'Quick identity sheet for FOL & propositional logic.',
        content: '• p → q ≡ ¬p ∨ q ≡ ¬q → ¬p (contrapositive)\n• ¬∀x P(x) ≡ ∃x ¬P(x); ¬∃x P(x) ≡ ∀x ¬P(x)\n• ∀ distributes over ∧ (not ∨); ∃ distributes over ∨ (not ∧)\n• Modus Ponens: (p ∧ (p → q)) ⇒ q; Modus Tollens: (¬q ∧ (p → q)) ⇒ ¬p',
      },
    ],
  },
  {
    code: 'DL',
    name: 'Digital Logic',
    shortName: 'Digital Logic',
    slug: 'digital-logic',
    icon: '⚡',
    color: '#06b6d4',
    order: 3,
    targetDailyCount: 6,
    targetNatCount: 2,
    description: 'Boolean algebra, K-maps, combinational & sequential circuits, and binary number representation.',
    syllabusTopics: [
      { title: 'Boolean Algebra & Minimization', subtopics: ['Logic gates & universal gates (NAND/NOR)', 'Canonical SOP/POS forms', 'Karnaugh maps & prime implicants', 'Quine-McCluskey basics'] },
      { title: 'Combinational & Sequential Circuits', subtopics: ['MUX, DEMUX, decoders, encoders, adders', 'Latches and flip-flops (SR, JK, D, T)', 'Counters & shift registers', 'FSM analysis & synthesis'] },
      { title: 'Number Representations & Computer Arithmetic', subtopics: ['Signed magnitude, 1s/2s complement', 'Fixed-point arithmetic & overflow', 'IEEE-754 floating point (32-bit/64-bit)', 'Radix conversions'] },
    ],
    studyMaterials: [
      {
        id: 'dl-formula-1',
        title: 'IEEE-754 Single Precision (32-bit)',
        type: 'formula',
        summary: 'Bit layout, bias, normalized & denormalized numbers.',
        content: '• Layout: 1 sign bit | 8 exponent bits (bias = 127) | 23 mantissa/fraction bits\n• Normalized value: (-1)^S × (1.M)_2 × 2^(E - 127) for 1 ≤ E ≤ 254\n• Subnormal (E=0, M≠0): (-1)^S × (0.M)_2 × 2^(-126)\n• E=255, M=0 → ±∞; E=255, M≠0 → NaN\n• 2s complement n-bit range: [-2^(n-1), 2^(n-1) - 1]',
      },
      {
        id: 'dl-notes-1',
        title: 'Flip-Flop Characteristic Equations',
        type: 'notes',
        summary: 'State transitions and excitation tables.',
        content: '• SR: Q+ = S + R\'Q (with SR=0)\n• D: Q+ = D\n• JK: Q+ = JQ\' + K\'Q\n• T: Q+ = T ⊕ Q\n• Ripple counter (n FF): delay = n·t_pd; Synchronous counter: faster, delay ≈ t_pd + t_gate',
      },
    ],
  },
  {
    code: 'COA',
    name: 'Computer Organization and Architecture',
    shortName: 'COA',
    slug: 'computer-organization-and-architecture',
    icon: '🖥️',
    color: '#0ea5e9',
    order: 4,
    targetDailyCount: 7,
    targetNatCount: 2,
    description: 'Instruction sets, ALU & control, pipelining, memory hierarchy, cache mapping, and I/O interfaces.',
    syllabusTopics: [
      { title: 'Machine Instructions & Addressing Modes', subtopics: ['RISC vs CISC', 'Addressing modes & effective address', 'ALU, data-path, hardwired vs microprogrammed control'] },
      { title: 'Instruction Pipelining', subtopics: ['Pipeline stages & throughput', 'Structural, data, and control hazards', 'Operand forwarding & branch prediction', 'Speedup calculations'] },
      { title: 'Memory Hierarchy & I/O', subtopics: ['Direct, fully associative, set-associative cache', 'Write-through vs write-back', 'AMAT & hit ratio', 'Interrupts and DMA'] },
    ],
    studyMaterials: [
      {
        id: 'coa-formula-1',
        title: 'Cache Mapping & Pipeline Formulas',
        type: 'formula',
        summary: 'Core formulas for GATE COA numericals.',
        content: '• Address bits = Tag + Index + Block Offset (Byte Offset)\n• Block offset = log2(Block Size in bytes)\n• Set Index = log2(Cache Size / (Block Size × Associativity))\n• AMAT = Hit Time + Miss Rate × Miss Penalty\n• Pipeline speedup S = T_nonpipe / T_pipe; with k stages & stall cycles: CPI = 1 + Stall cycles/instr\n• Amdahl’s Law: S = 1 / ((1 - f) + f / k)',
      },
      {
        id: 'coa-notes-1',
        title: 'Hazard Resolution Summary',
        type: 'notes',
        summary: 'Distinguishing RAW, WAR, WAW and control stalls.',
        content: '• RAW (Read After Write): true dependency — resolved via forwarding (except load-use stall of 1 cycle)\n• WAR (anti-dependency) & WAW (output dependency): false dependencies — solved by register renaming\n• Control hazards: delayed branching, branch prediction, static/dynamic BTB',
      },
    ],
  },
  {
    code: 'PDS',
    name: 'Programming and Data Structures',
    shortName: 'Prog. & DS',
    slug: 'programming-and-data-structures',
    icon: '🌳',
    color: '#10b981',
    order: 5,
    targetDailyCount: 10,
    targetNatCount: 2,
    description: 'C programming semantics, recursion, arrays, stacks, queues, linked lists, trees, BSTs, heaps, and graphs.',
    syllabusTopics: [
      { title: 'Programming in C', subtopics: ['Pointers & pointer arithmetic', 'Scoping, storage classes & static variables', 'Recursion & call stacks', 'Parameter passing & structs'] },
      { title: 'Linear Data Structures', subtopics: ['Arrays & address calculation', 'Stacks & expression evaluation', 'Circular queues & priority queues', 'Singly, doubly & circular linked lists'] },
      { title: 'Non-Linear Data Structures', subtopics: ['Binary trees & traversals', 'BST & AVL rotations', 'Binary heaps (min/max heap)', 'Hashing & collision resolution'] },
    ],
    studyMaterials: [
      {
        id: 'pds-notes-1',
        title: 'Tree & Heap Key Properties',
        type: 'notes',
        summary: 'Essential tree invariants & C recursion pitfalls.',
        content: '• Strictly binary tree with L leaves: L-1 internal nodes, total 2L-1 nodes\n• Unlabeled binary trees on n nodes: Catalan C_n = C(2n,n)/(n+1)\n• Build-Heap (Floyd bottom-up): O(n); Heap insert/extract: O(log n)\n• AVL tree height with n nodes: h < 1.44 log2(n+2); min nodes N(h) = N(h-1)+N(h-2)+1\n• Inorder + Preorder (or Postorder) uniquely reconstructs a binary tree',
      },
      {
        id: 'pds-ref-1',
        title: 'Hashing & Collision Handling',
        type: 'reference',
        summary: 'Expected probes under uniform hashing (load factor α = n/m).',
        content: '• Separate chaining: unsuccessful ≈ 1 + α, successful ≈ 1 + α/2\n• Open addressing (linear probing): suffers primary clustering\n• Quadratic probing: avoids primary clustering, may have secondary clustering\n• Double hashing: h(k,i) = (h1(k) + i·h2(k)) mod m',
      },
    ],
  },
  {
    code: 'ALGO',
    name: 'Algorithms',
    shortName: 'Algorithms',
    slug: 'algorithms',
    icon: '🧮',
    color: '#22c55e',
    order: 6,
    targetDailyCount: 9,
    targetNatCount: 2,
    description: 'Asymptotic analysis, recurrences, sorting/searching, greedy, dynamic programming, and graph algorithms.',
    syllabusTopics: [
      { title: 'Analysis & Recurrences', subtopics: ['O, Ω, Θ, o, ω notations', 'Master theorem & substitution method', 'Amortized analysis'] },
      { title: 'Algorithm Design Paradigms', subtopics: ['Divide and conquer', 'Greedy (Huffman, Fractional Knapsack, MST)', 'Dynamic programming (LCS, 0/1 Knapsack, MCM, Bellman-Ford, Floyd-Warshall)'] },
      { title: 'Graph & Sorting Algorithms', subtopics: ['BFS, DFS, topological sort, SCC', 'Dijkstra, Bellman-Ford, Prim, Kruskal', 'QuickSort, MergeSort, HeapSort, lower bounds'] },
    ],
    studyMaterials: [
      {
        id: 'algo-formula-1',
        title: 'Master Theorem & Complexity Table',
        type: 'formula',
        summary: 'T(n) = aT(n/b) + f(n) and sorting complexities.',
        content: '• Case 1: f(n) = O(n^(log_b a - ε)) ⇒ Θ(n^(log_b a))\n• Case 2: f(n) = Θ(n^(log_b a) log^k n) ⇒ Θ(n^(log_b a) log^(k+1) n)\n• Case 3: f(n) = Ω(n^(log_b a + ε)) + regularity ⇒ Θ(f(n))\n• Dijkstra (binary heap): O((V+E) log V) — requires non-negative weights\n• Bellman-Ford: O(VE) — handles negative edges & detects negative cycles\n• Floyd-Warshall: O(V³); Comparison sort lower bound: Ω(n log n)',
      },
      {
        id: 'algo-notes-1',
        title: 'Huffman Coding & TRE-Relevant Signal Encoding',
        type: 'notes',
        summary: 'Optimal prefix-free coding used in data & audio compression.',
        content: '• Huffman algorithm is greedy, runs in O(n log n), produces optimal prefix-free binary codes\n• Weighted external path length equals total encoded bits\n• Note: For GATE CS/IT questions, concepts like sampling/quantization bit-rates, prefix codes, and frequency-domain indexing overlap nicely with foundational CS-for-audio reasoning without compromising pure algorithmic rigor.',
      },
    ],
  },
  {
    code: 'TOC',
    name: 'Theory of Computation',
    shortName: 'TOC',
    slug: 'theory-of-computation',
    icon: '🤖',
    color: '#ec4899',
    order: 7,
    targetDailyCount: 7,
    targetNatCount: 1,
    description: 'Regular languages, finite automata, CFGs, pushdown automata, Turing machines, and undecidability.',
    syllabusTopics: [
      { title: 'Regular Languages', subtopics: ['DFA, NFA, ε-NFA & minimization', 'Regular expressions & Myhill-Nerode', 'Pumping lemma & closure properties'] },
      { title: 'Context-Free Languages', subtopics: ['CFGs & ambiguity', 'CNF & GNF', 'DPDA vs NPDA', 'Closure & pumping lemma for CFLs'] },
      { title: 'Turing Machines & Undecidability', subtopics: ['Recursive vs recursively enumerable', 'Halting problem & reductions', 'Rice’s theorem & PCP'] },
    ],
    studyMaterials: [
      {
        id: 'toc-ref-1',
        title: 'Closure & Decidability Matrix',
        type: 'reference',
        summary: 'One of the highest-scoring tables in GATE CS.',
        content: '• Regular: closed under ALL (∪, ∩, complement, diff, concat, *, reversal, homomorphism). All standard decision problems decidable.\n• CFL: closed under ∪, concat, *, reversal, homomorphism; NOT closed under ∩ or complement.\n• DCFL: closed under complement; NOT closed under ∪ or ∩.\n• REC (Decidable): closed under all except arbitrary homomorphism.\n• RE (Semi-decidable): NOT closed under complement!\n• Rice’s Theorem: Any non-trivial semantic property of RE languages is undecidable.',
      },
    ],
  },
  {
    code: 'CD',
    name: 'Compiler Design',
    shortName: 'Compilers',
    slug: 'compiler-design',
    icon: '⚙️',
    color: '#f97316',
    order: 8,
    targetDailyCount: 6,
    targetNatCount: 1,
    description: 'Lexical analysis, LL/LR parsing, SDT, intermediate code, runtime environments, and optimization.',
    syllabusTopics: [
      { title: 'Lexical Analysis & Parsing', subtopics: ['Tokens & maximal munch', 'FIRST & FOLLOW sets', 'LL(1) parsing', 'LR(0), SLR(1), LALR(1), CLR(1)'] },
      { title: 'Syntax-Directed Translation & IR', subtopics: ['S-attributed vs L-attributed definitions', 'Three-address code & SSA', 'Basic blocks & flow graphs'] },
      { title: 'Code Optimization', subtopics: ['Local & loop optimizations', 'Liveness analysis & register allocation', 'Common subexpression & dead code elimination'] },
    ],
    studyMaterials: [
      {
        id: 'cd-notes-1',
        title: 'Parser Hierarchy & Conflicts',
        type: 'notes',
        summary: 'Power ordering and exact conflict causes.',
        content: '• Power: LL(1) ⊂ SLR(1) ⊂ LALR(1) ⊂ CLR(1)\n• SLR(1) vs LALR(1): same number of states; LALR uses propagated lookaheads so fewer reduce/reduce conflicts (never new shift/reduce conflicts).\n• Left recursion or left factoring breaks LL(1) grammars.\n• S-attributed SDT: synthesized attributes only (bottom-up); L-attributed: synthesized + restricted inherited attributes.',
      },
    ],
  },
  {
    code: 'OS',
    name: 'Operating Systems',
    shortName: 'OS',
    slug: 'operating-systems',
    icon: '🧵',
    color: '#eab308',
    order: 9,
    targetDailyCount: 8,
    targetNatCount: 1,
    description: 'Processes, threads, CPU scheduling, synchronization, deadlocks, memory management, virtual memory, and disk/file systems.',
    syllabusTopics: [
      { title: 'Processes & CPU Scheduling', subtopics: ['Fork/process tree problems', 'FCFS, SJF, SRTF, Round Robin, Priority', 'Threads & context switching'] },
      { title: 'Synchronization & Deadlocks', subtopics: ['Critical section, mutex, semaphores, monitors', 'Classic sync problems', 'Coffman conditions, Banker’s algorithm, RAG'] },
      { title: 'Memory & Storage Management', subtopics: ['Paging, multilevel paging, TLB & EMAT', 'Segmentation & thrashing', 'FIFO, LRU, Optimal page replacement', 'Inodes & disk scheduling (SCAN/C-SCAN/SSTF)'] },
    ],
    studyMaterials: [
      {
        id: 'os-formula-1',
        title: 'Virtual Memory, TLB & Fork Formulas',
        type: 'formula',
        summary: 'High-frequency numerical formulas.',
        content: '• EMAT (TLB) = p(t_TLB + t_mem) + (1-p)(t_TLB + (k+1)·t_mem) for k-level paging\n• Number of processes after n unconditional fork() calls: 2^n (new children: 2^n - 1)\n• Max processes without deadlock with m resources & max need k_i: m ≥ Σ(k_i - 1) + 1\n• Wait Time = Turnaround Time - Burst Time; TAT = Completion Time - Arrival Time\n• Belady’s anomaly occurs in FIFO, NOT in stack algorithms (LRU, Optimal)',
      },
    ],
  },
  {
    code: 'DBMS',
    name: 'Databases and DBMS',
    shortName: 'DBMS',
    slug: 'databases-and-dbms',
    icon: '🗄️',
    color: '#14b8a6',
    order: 10,
    targetDailyCount: 6,
    targetNatCount: 1,
    description: 'ER modeling, relational algebra, SQL, functional dependencies, normalization, transactions, concurrency, and B/B+ trees.',
    syllabusTopics: [
      { title: 'ER Model, Relational Algebra & SQL', subtopics: ['Keys & cardinality constraints', 'Selection, projection, joins, division', 'SQL aggregation, nested & correlated queries', 'NULL semantics'] },
      { title: 'Normalization & Functional Dependencies', subtopics: ['Attribute closure & candidate keys', 'Minimal/canonical cover', '1NF, 2NF, 3NF, BCNF', 'Lossless join & dependency preservation'] },
      { title: 'Transactions & Indexing', subtopics: ['ACID properties', 'Conflict & view serializability', '2PL, timestamp ordering, recoverability', 'B-tree & B+ tree order/height'] },
    ],
    studyMaterials: [
      {
        id: 'dbms-notes-1',
        title: 'Normal Forms & Serializability Rules',
        type: 'notes',
        summary: 'Decision rules tested every year.',
        content: '• 3NF: for every non-trivial X→A, either X is superkey OR A is a prime attribute. Always has lossless + dependency-preserving decomposition.\n• BCNF: for every non-trivial X→A, X must be superkey. Lossless always exists, dependency preservation NOT guaranteed.\n• Conflict serializable iff precedence (serialization) graph is acyclic (DAG).\n• B+ tree: leaf nodes store all keys & linked list for fast range queries; internal node order p holds p pointers & p-1 keys.',
      },
    ],
  },
  {
    code: 'CN',
    name: 'Computer Networks',
    shortName: 'Networks',
    slug: 'computer-networks',
    icon: '🌐',
    color: '#f43f5e',
    order: 11,
    targetDailyCount: 6,
    targetNatCount: 0,
    description: 'OSI/TCP-IP layers, data link flow/error control, IP addressing & subnetting, routing, TCP/UDP, and application protocols.',
    syllabusTopics: [
      { title: 'Layering & Data Link Layer', subtopics: ['OSI vs TCP/IP', 'CRC & Hamming distance', 'Stop-and-Wait, Go-Back-N, Selective Repeat', 'CSMA/CD, ALOHA, Ethernet'] },
      { title: 'Network Layer', subtopics: ['IPv4 CIDR subnetting & supernetting', 'Fragmentation (MTU/MF/offset)', 'Distance vector vs link state (RIP/OSPF)', 'ARP, ICMP, NAT'] },
      { title: 'Transport & Application Layers', subtopics: ['TCP handshake, flow & congestion control (AIMD)', 'UDP, DNS, HTTP, SMTP, FTP', 'Sockets & port numbers'] },
    ],
    studyMaterials: [
      {
        id: 'cn-formula-1',
        title: 'Flow Control, CSMA/CD & Subnetting',
        type: 'formula',
        summary: 'Essential GATE CN equations.',
        content: '• Efficiency η = W / (1 + 2a), where a = T_prop / T_trans\n• Stop-and-Wait: W=1; Go-Back-N: W = 2^k - 1; Selective Repeat: W = 2^(k-1)\n• CSMA/CD minimum frame length: T_trans ≥ 2·T_prop ⇒ L_min = 2·B·T_prop\n• IPv4 /n subnet: 2^(32-n) total addresses, 2^(32-n) - 2 usable hosts\n• Fragment offset field is measured in units of 8 bytes; non-last fragments must be multiple of 8 bytes\n• Single-bit error correction Hamming distance: d_min ≥ 2t + 1; detection: d_min ≥ t + 1',
      },
    ],
  },
];

export const GATE_SUBJECT_BY_CODE: Record<string, GateSubjectDefinition> = Object.fromEntries(
  GATE_CS_SUBJECTS.map((s) => [s.code, s])
);

export const GATE_SUBJECT_BY_SLUG: Record<string, GateSubjectDefinition> = Object.fromEntries(
  GATE_CS_SUBJECTS.map((s) => [s.slug, s])
);

export const GATE_TOTAL_DAILY_QUESTIONS = 80;
export const GATE_DAILY_DURATION_MINUTES = 80;
export const GATE_TOTAL_DAILY_NAT = 16;
export const GATE_TOTAL_DAILY_MCQ = 64;

/* ─── BPSC TRE & STET Definition (80 Qs / 80 Mins Holistic, Bilingual Hindi + English) ─── */

export type TreDayType = 'MUSIC' | 'GENERAL';

export interface TreSubjectDefinition {
  code: string;
  name: string;
  shortName: string;
  icon: string;
  color: string;
  order: number;
  generalDayCount: number; // Counts on alternate 'GENERAL' day — must sum to 80
  description: string;
  topics: string[];
}

/**
 * Music day: 80 Music questions (bilingual Hindi + English).
 * General (alternate) day: 15+15+10+10+10+10+10 = 80 questions (bilingual Hindi + English).
 */
export const TRE_SUBJECTS: TreSubjectDefinition[] = [
  {
    code: 'MUSIC',
    name: 'Music (Sangeet)',
    shortName: 'Music',
    icon: '🎵',
    color: '#a855f7',
    order: 1,
    generalDayCount: 0,
    description: 'Hindustani & Carnatic music theory, ragas, talas, swaras, shruti, gharanas, instruments, composers, and music history.',
    topics: [
      'Naad, Shruti, Swara, Saptak, Alankar, and Thaat (10 Thaats of Bhatkhande)',
      'Raga lakshana: Vadi, Samvadi, Anuvadi, Vivadi, Pakad, Aroha-Avaroha, Time theory (Purvanga/Uttaranga)',
      'Tala system: Matra, Vibhag, Sam, Tali, Khali, Avartan, Laya, Layakari (Dwigun, Tigun, Chaugun)',
      'Major Talas: Teental, Ektaal, Chautaal, Jhaptal, Rupak, Dadra, Keherwa, Dhamar, Tilwada, Sultaal',
      'Musical forms: Dhrupad, Dhamar, Khayal, Thumri, Tappa, Tarana, Bhajan, Ghazal, Dadra, Folk music of Bihar/India',
      'Gharanas & Masters: Gwalior, Agra, Kirana, Patiala, Jaipur-Atrauli, Banaras, Delhi, Maihar',
      'Grantha & Scholars: Natyashastra (Bharata), Brihaddeshi (Matanga), Sangeet Ratnakara (Sharangadeva), Sangeet Parijat (Ahobal), Bhatkhande, Vishnu Digambar Paluskar',
      'Instruments & classification (Tat, Sushir, Avanaddha, Ghana), notation systems (Bhatkhande & Paluskar), Carnatic basics',
    ],
  },
  {
    code: 'MATH',
    name: 'Math',
    shortName: 'Math',
    icon: '📐',
    color: '#3b82f6',
    order: 2,
    generalDayCount: 15,
    description: 'Arithmetic, algebra, geometry, mensuration, trigonometry, statistics, and elementary number theory.',
    topics: ['Number system, HCF/LCM, simplification', 'Percentage, profit/loss, SI/CI, ratio & proportion', 'Time-work, speed-distance, average', 'Linear & quadratic equations, AP/GP', 'Geometry, mensuration, trigonometry, probability & stats'],
  },
  {
    code: 'HIST',
    name: 'Modern History',
    shortName: 'Modern Hist.',
    icon: '📜',
    color: '#f59e0b',
    order: 3,
    generalDayCount: 15,
    description: 'Indian freedom struggle, British expansion, socio-religious reforms, constitutional acts, and Bihar in the national movement.',
    topics: ['1857 Revolt & aftermath', 'Socio-religious reform movements', 'INC foundation, Moderates & Extremists', 'Gandhian era: Champaran, Non-Cooperation, Civil Disobedience, Quit India', 'Revolutionary movements, Constitutional Acts (1909/1919/1935), Independence & Bihar leaders'],
  },
  {
    code: 'IND_GEO',
    name: 'Indian Geography',
    shortName: 'India Geo.',
    icon: '🗺️',
    color: '#059669',
    order: 4,
    generalDayCount: 10,
    description: 'Physiography, drainage, monsoon climate, soils, vegetation, agriculture, minerals, and Bihar geography.',
    topics: ['Physical divisions: Himalayas, Plains, Peninsular Plateau, Coasts, Islands', 'River systems (Himalayan & Peninsular)', 'Indian monsoon, soils, national parks & biosphere reserves', 'Agriculture, minerals, industries & transport', 'Geography of Bihar: rivers, districts, soils, crops, forests'],
  },
  {
    code: 'GLO_GEO',
    name: 'Global Geography',
    shortName: 'World Geo.',
    icon: '🌐',
    color: '#0891b2',
    order: 5,
    generalDayCount: 10,
    description: 'Earth structure, atmosphere, ocean currents, continents, straits, deserts, mountains, and world resources.',
    topics: ['Latitudes, longitudes, earth movements, seasons', 'Atmosphere layers, winds, cyclones, pressure belts', 'Ocean currents, salinity, straits & canals', 'Major mountains, plateaus, deserts, grasslands & lakes', 'World minerals, agriculture & climate zones'],
  },
  {
    code: 'SCI',
    name: 'Science',
    shortName: 'Science',
    icon: '🔬',
    color: '#06b6d4',
    order: 6,
    generalDayCount: 10,
    description: 'Physics, Chemistry, and Biology essentials at BPSC TRE General Studies level.',
    topics: ['Physics: motion, force, optics, sound, electricity, magnetism, SI units', 'Chemistry: atoms, periodic table, acids-bases-salts, metals, everyday chemistry', 'Biology: cell, human organ systems, nutrition, vitamins, diseases, ecology & plants'],
  },
  {
    code: 'ENG',
    name: 'English',
    shortName: 'English',
    icon: '📖',
    color: '#ec4899',
    order: 7,
    generalDayCount: 10,
    description: 'Grammar, vocabulary, sentence correction, idioms, active-passive voice, narration, and comprehension.',
    topics: ['Parts of speech, articles, prepositions, subject-verb agreement', 'Tenses, modals, active/passive voice, direct/indirect speech', 'Synonyms, antonyms, one-word substitution, idioms & phrases', 'Error spotting, sentence improvement & spelling'],
  },
  {
    code: 'HIN',
    name: 'Hindi',
    shortName: 'Hindi',
    icon: '✍️',
    color: '#f97316',
    order: 8,
    generalDayCount: 10,
    description: 'Hindi vyakaran (grammar), sandhi, samas, ras, chhand, alankar, muhavare, and vocabulary.',
    topics: ['वर्णमाला, संधि, समास, उपसर्ग एवं प्रत्यय', 'संज्ञा, सर्वनाम, विशेषण, क्रिया, काल एवं वाक्य शुद्धि', 'पर्यायवाची, विलोम, अनेकार्थी एवं वाक्यांश के लिए एक शब्द', 'मुहावरे, लोकोक्तियाँ, रस, छंद एवं अलंकार'],
  },
];

export const TRE_SUBJECT_BY_CODE: Record<string, TreSubjectDefinition> = Object.fromEntries(
  TRE_SUBJECTS.map((s) => [s.code, s])
);

export const TRE_TOTAL_DAILY_QUESTIONS = 80;
export const TRE_DAILY_DURATION_MINUTES = 80;

/**
 * Deterministic alternate-day rotation anchored to 2026-12-25 (MUSIC day):
 * - 2026-12-25 -> MUSIC (80 Music Qs, bilingual Hindi + English)
 * - 2026-12-26 -> GENERAL (80 Qs across Math, Modern History, Indian Geo, Global Geo, Science, English, Hindi)
 * Alternates every single calendar day thereafter.
 */
export function getTreDayMode(dateStr: string): TreDayType {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!m) return 'MUSIC';
  const targetMs = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const anchorMs = Date.UTC(2026, 11, 25); // 2026-12-25 IST
  const diffDays = Math.floor((targetMs - anchorMs) / 86400000);
  return Math.abs(diffDays) % 2 === 0 ? 'MUSIC' : 'GENERAL';
}
