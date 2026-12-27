import { SebiItStudyTopic } from '@/lib/types/sebi';

/**
 * Module 2: SEBI Grade A – Phase II IT Paper (Paper 2, 100 Objective MCQs, 180 mins, +1/−0.25).
 * Advanced, SEBI-exam-focused repository covering DS (40%), ALGO (30%), OOP (20%), STR (10%).
 * Emphasizes internal working, Java/C++ snippets, complexity, dry runs, edge cases, comparisons & bug finding.
 */
export const SEBI_P2_TOPICS: SebiItStudyTopic[] = [
  {
    slug: 'p2:ds-linear-hashing',
    paperCode: 'SEBI_P2_P2',
    subjectCode: 'DS',
    subjectName: 'Data Structures',
    topic: 'Arrays, Matrices, Linked Lists, Stacks, Queues & Hashing',
    subtopics: ['Row/Col Major Addressing', 'Fast/Slow Pointers', 'Monotonic Stack', 'Circular Queue', 'Open Addressing vs Chaining', 'JSON Object Paths'],
    isOfficialSyllabus: true,
    definitionAndOverview: 'Core linear foundations powering ~20+ Phase II MCQs. Focuses on address math, pointer-manipulation bugs, monotonic stack tracing, hash collision probing, and nested JSON lookups.',
    detailedExplanation: [
      '2D Row-Major address of A[i][j] (0-based, C/Java): Base + (i × Cols + j) × sizeof(T). Column-Major: Base + (j × Rows + i) × sizeof(T).',
      'Floyd’s Cycle Detection moves slow by 1, fast by 2: detects cycle in O(n) time / O(1) space. To find cycle start, reset slow to head and step both by 1.',
      'Monotonic Stack solves Next Greater Element, Stock Span, and Largest Histogram Rectangle in O(n) amortized (each element pushed & popped at most once!).',
      'JSON objects parse into nested hash maps/trees: average key lookup is O(1) per nesting level.',
    ],
    internalWorking: [
      'Circular Queue uses modulo wrap: full when (rear + 1) % N == front; empty when front == -1 (or front == rear depending on sentinel slot).',
      'Linear Probing h(k, i) = (h1(k) + i) % m suffers primary clustering; Double Hashing eliminates both primary & secondary clustering.',
    ],
    syntaxOrExamples: [
      'Postfix eval: push operands; on operator pop b THEN pop a → push (a op b) [order matters for − and /!].',
    ],
    diagram: 'Next Greater [2,1,2,4,3]: Stack holds decreasing indices → pops yield [4,2,4,-1,-1]',
    keyDistinctions: [
      { termA: 'Separate Chaining', termB: 'Open Addressing', difference: 'Chaining uses extra node pointers (load factor α can exceed 1); Open addressing stores in-array (requires α < 1, better CPU cache locality).' },
    ],
    complexityTable: [
      { operation: 'Array Random Access', time: 'O(1)', space: 'O(n)' },
      { operation: 'Linked List Insert at Head', time: 'O(1)', space: 'O(1)' },
      { operation: 'Monotonic Stack (NGE)', time: 'O(n)', space: 'O(n)' },
      { operation: 'Hash Lookup (avg / worst)', time: 'O(1) / O(n)', space: 'O(n)' },
    ],
    codeExample: {
      lang: 'cpp',
      title: 'Subtle Linked-List Reversal Bug Check',
      code: 'Node* prev = nullptr, *curr = head;\nwhile (curr) {\n  Node* nxt = curr->next;\n  curr->next = prev;\n  prev = curr;\n  curr = nxt;\n}\nreturn prev;',
      output: 'Returns new head in O(n) time, O(1) space. Omitting nxt loses tail!',
    },
    numericalOrDryRun: {
      title: 'Linear Probing Collision',
      problem: 'Table size 7, h(k) = k mod 7. Insert 10, 17, 24, 3.',
      steps: ['10→3; 17→3(collides)→4; 24→3(collides 3,4)→5; 3→3(collides 3,4,5)→6.'],
      answer: 'Index 3:10, 4:17, 5:24, 6:3',
    },
    commonTraps: [
      'Swapping operand order (b − a instead of a − b) in postfix stack evaluation.',
      'Dereferencing fast->next->next without checking fast && fast->next in linked list loops.',
    ],
    shortcuts: ['Each element pushed+popped once inside a monotonic stack ⇒ O(n), NOT O(n²) despite the nested while loop!'],
    miniMcq: {
      question: 'Which collision resolution technique eliminates both primary and secondary clustering in open addressing?',
      options: ['A. Linear probing', 'B. Quadratic probing', 'C. Double hashing', 'D. Separate chaining', 'E. Folding'],
      correct: 'C',
      explanation: 'Double hashing computes step size via a second key-dependent hash h2(k), preventing both primary & secondary clusters.',
    },
  },
  {
    slug: 'p2:ds-trees-heaps',
    paperCode: 'SEBI_P2_P2',
    subjectCode: 'DS',
    subjectName: 'Data Structures',
    topic: 'Binary Trees, BST, AVL Rotations & Binary Heaps',
    subtopics: ['Traversals & Reconstruction', 'BST Validation Trap', 'AVL LL/RR/LR/RL', 'Build-Heap vs Insert', 'Top-K Pattern'],
    isOfficialSyllabus: true,
    definitionAndOverview: 'High-yield Phase II topic testing traversal reconstruction, BST validity traps, AVL balance factors, and heapify complexity/traces.',
    detailedExplanation: [
      'Inorder of a BST is strictly sorted ascending; Preorder + Inorder (or Postorder + Inorder) uniquely reconstructs any binary tree with distinct keys.',
      'BST Validation TRAP: checking only left.val < node.val < right.val is WRONG! Every node must satisfy inherited (minBound, maxBound) from ancestors.',
      'AVL Balance Factor BF = height(L) − height(R) ∈ {−1, 0, +1}. Unbalanced fixes: LL (right rotate), RR (left rotate), LR (left then right), RL (right then left).',
    ],
    internalWorking: [
      'Binary Heap stored in 0-based array: parent=(i−1)/2, left=2i+1, right=2i+2. Max-heap guarantees root is max, NOT that array is sorted!',
    ],
    syntaxOrExamples: [
      'Minimum nodes in AVL tree of height h: N(0)=1, N(1)=2, N(h)=N(h−1)+N(h−2)+1.',
    ],
    diagram: 'LL Imbalance:    z            y\n                /   Right→   / \\\n               y            x   z\n              /\n             x',
    keyDistinctions: [
      { termA: 'Min-Heap Extract-Min', termB: 'Min-Heap Search Arbitrary Key', difference: 'Extract-Min is O(log n); searching an arbitrary key is O(n) because siblings have no ordering!' },
    ],
    complexityTable: [
      { operation: 'BST Search (avg / skewed)', time: 'O(log n) / O(n)', space: 'O(h)' },
      { operation: 'AVL Search/Insert/Delete', time: 'O(log n)', space: 'O(log n)' },
      { operation: 'Floyd Build-Heap', time: 'O(n)', space: 'O(1)' },
      { operation: 'Heap Top-K from N stream', time: 'O(N log K)', space: 'O(K)' },
    ],
    codeExample: {
      lang: 'java',
      title: 'Correct BST Validator with Bounds',
      code: 'boolean isBST(Node n, long lo, long hi) {\n  if (n == null) return true;\n  if (n.val <= lo || n.val >= hi) return false;\n  return isBST(n.left, lo, n.val) && isBST(n.right, n.val, hi);\n}',
      output: 'Use Long.MIN_VALUE / MAX_VALUE to avoid int overflow edge case!',
    },
    numericalOrDryRun: {
      title: 'Heap Insert Trace',
      problem: 'Insert 1, 5, 3, 7, 2 into Max-Heap initially empty.',
      steps: ['[1] → [5,1] → [5,1,3] → [7,5,3,1] → [7,5,3,1,2].'],
      answer: '[7, 5, 3, 1, 2]',
    },
    commonTraps: [
      'Using Integer.MIN_VALUE as lower bound when a node legitimately holds Integer.MIN_VALUE.',
      'Assuming Preorder + Postorder uniquely defines any binary tree (only true for FULL binary trees!).',
    ],
    miniMcq: {
      question: 'Inserting keys 10, 20, 30 into an initially empty AVL tree triggers which rotation?',
      options: ['A. LL (Right)', 'B. RR (Left)', 'C. LR (Left-Right)', 'D. RL (Right-Left)', 'E. No rotation'],
      correct: 'B',
      explanation: '10 → 20 → 30 leans straight right (BF at 10 = −2, child 20 BF = −1) ⇒ RR single Left Rotation yielding root 20.',
    },
  },
  {
    slug: 'p2:algo-paradigms-complexity',
    paperCode: 'SEBI_P2_P2',
    subjectCode: 'ALGO',
    subjectName: 'Algorithms',
    topic: 'Sorting, Binary Search, Greedy, DP, Backtracking & Complexity',
    subtopics: ['Binary Search Variants', 'Quick/Merge/Heap Comparisons', 'DP State Transitions', 'Backtracking Pruning', 'Amortized & Space'],
    isOfficialSyllabus: true,
    definitionAndOverview: 'Accounts for 30% (30 MCQs) of Phase II. Emphasizes algorithm selection under constraints, DP table dry runs, recurrence solving, and subtle off-by-one/bug hunting.',
    detailedExplanation: [
      'Binary search mid calculation: ALWAYS use mid = lo + (hi - lo) / 2 to avoid signed 32-bit integer overflow when lo + hi > 2^31 − 1.',
      'Use DP when BOTH Optimal Substructure AND Overlapping Subproblems exist (e.g., 0/1 Knapsack, LCS, Edit Distance). Use Greedy ONLY when Greedy Choice Property is provably optimal (Activity Selection, Huffman).',
      'Backtracking explores decision trees depth-first with constraint pruning (worst-case exponential, e.g., N-Queens, Subset Sum).',
    ],
    internalWorking: [
      'LCS recurrence: if a[i]==b[j] dp[i][j]=1+dp[i-1][j-1], else max(dp[i-1][j], dp[i][j-1]); O(mn) time & space (rolling row reduces space to O(min(m,n))).',
    ],
    syntaxOrExamples: [
      '0/1 Knapsack 1D space optimization MUST loop capacity w BACKWARD (W down to wt[i]) so each item is used at most once!',
    ],
    keyDistinctions: [
      { termA: 'Divide & Conquer', termB: 'Dynamic Programming', difference: 'D&C splits into independent disjoint subproblems (MergeSort); DP caches overlapping subproblems (LCS/Knapsack).' },
    ],
    complexityTable: [
      { operation: 'Merge Sort', time: 'O(n log n) always', space: 'O(n) stable' },
      { operation: 'Quick Sort (avg / worst)', time: 'O(n log n) / O(n²)', space: 'O(log n) unstable' },
      { operation: 'Counting Sort', time: 'O(n + k)', space: 'O(k) stable' },
      { operation: '0/1 Knapsack (DP)', time: 'O(nW)', space: 'O(W) optimized' },
    ],
    codeExample: {
      lang: 'java',
      title: '1D 0/1 Knapsack Loop Direction Bug',
      code: 'for (int i = 0; i < n; i++)\n  for (int w = W; w >= wt[i]; w--)\n    dp[w] = Math.max(dp[w], val[i] + dp[w - wt[i]]);',
      output: 'Looping w forward turns 0/1 Knapsack into Unbounded Knapsack!',
    },
    numericalOrDryRun: {
      title: 'LCS Length Trace',
      problem: 'Find LCS length of "SEBI" and "BESI".',
      steps: ['Subsequences of len 2: "SI", "BI", "EI". No len 3 common subsequence. Wait: "BI" (B..I), "EI" (E..I), "SI" (S..I) ⇒ check index orders!'],
      answer: 'Length = 2 (e.g., "EI", "BI", or "SI")',
    },
    commonTraps: [
      'Looping 0/1 Knapsack capacity forward in 1D DP (reuses item infinitely!).',
      'Infinite loop in binary search when hi = mid vs lo = mid without matching mid rounding.',
    ],
    shortcuts: ['Any comparison-based sorting algorithm has lower bound Ω(n log n) comparisons in the worst case.'],
    miniMcq: {
      question: 'In 1D space-optimized 0/1 Knapsack DP, changing the inner capacity loop from backward (W → wt[i]) to forward (wt[i] → W) computes what?',
      options: ['A. Fractional Knapsack', 'B. Unbounded Knapsack', 'C. Subset Sum = 0', 'D. Compile error', 'E. Identical result'],
      correct: 'B',
      explanation: 'Forward iteration allows the newly updated dp[w − wt[i]] from the SAME item i to be reused multiple times, turning it into Unbounded Knapsack.',
    },
  },
  {
    slug: 'p2:oop-java-cpp',
    paperCode: 'SEBI_P2_P2',
    subjectCode: 'OOP',
    subjectName: 'Object-Oriented Programming',
    topic: 'Polymorphism, Dispatch, Slicing & Java/C++ Pitfalls',
    subtopics: ['Static vs Dynamic Binding', 'Object Slicing', 'Diamond Problem', 'Access Modifiers', 'Copy Constructor / Shallow vs Deep'],
    isOfficialSyllabus: true,
    definitionAndOverview: '20% weightage (20 MCQs) heavily testing exact Java & C++ snippet output prediction, dispatch rules, slicing bugs, and design-principle violations.',
    detailedExplanation: [
      'In Java, instance METHODS use dynamic dispatch (runtime object type), whereas FIELDS and STATIC methods use static binding (reference compile-time type!).',
      'C++ Object Slicing occurs when a Derived object is copied BY VALUE into a Base variable — derived members & vptr override are silently sliced off.',
      'C++ Diamond Problem resolved via virtual inheritance (class B : virtual public A) so D inherits a single shared A subobject.',
    ],
    internalWorking: [
      'Shallow copy duplicates pointer addresses (double-free crash on destruction!). Deep copy allocates fresh heap memory and copies pointed contents.',
    ],
    syntaxOrExamples: [
      'Java: Parent p = new Child(); p.x reads Parent.x (field!), while p.show() invokes Child.show() (instance method!).',
    ],
    keyDistinctions: [
      { termA: 'Encapsulation', termB: 'Abstraction', difference: 'Encapsulation bundles data + methods with access control (hiding state); Abstraction hides implementation complexity exposing essential interface.' },
    ],
    codeExample: {
      lang: 'java',
      title: 'Classic Field vs Method Binding Output',
      code: 'class A { int x = 10; int get() { return x; } }\nclass B extends A { int x = 20; int get() { return x; } }\n// A ref = new B();\nSystem.out.println(ref.x + " " + ref.get());',
      output: '10 20',
    },
    numericalOrDryRun: {
      title: 'C++ Non-Virtual Method',
      problem: 'Base has non-virtual f() printing "B"; Derived hides f() printing "D". Base* p = new Derived(); p->f(); prints?',
      steps: ['Because f() is NOT virtual, binding happens statically at compile time from pointer type Base*.'],
      answer: '"B"',
    },
    commonTraps: [
      'Private methods in Java cannot be overridden (subclass method is a brand-new unrelated method).',
      'Default copy constructor in C++ performs shallow copy (dangerous for classes owning raw pointers!).',
    ],
    miniMcq: {
      question: 'In C++, what happens when a Derived object is passed by value to a function accepting Base b?',
      options: ['A. Dynamic dispatch works normally', 'B. Compile-time error', 'C. Object slicing drops Derived parts', 'D. Runtime ClassCastException', 'E. Memory doubles'],
      correct: 'C',
      explanation: 'Passing by value constructs a plain Base copy, slicing off Derived-specific fields and dynamic behavior; pass by Base& or Base* instead.',
    },
  },
  {
    slug: 'p2:strings-regex-kmp',
    paperCode: 'SEBI_P2_P2',
    subjectCode: 'STR',
    subjectName: 'String Manipulation',
    topic: 'Strings, Regex, Pattern Searching (KMP / Rabin-Karp)',
    subtopics: ['String Immutability & Pool', 'Regex Quantifiers & Anchors', 'KMP LPS Array', 'Rabin-Karp Rolling Hash', 'Sliding Window Substrings'],
    isOfficialSyllabus: true,
    definitionAndOverview: '10% weightage (10 MCQs) focusing on Java String pool output traps, regex matching, KMP LPS computation, and linear-time substring algorithms.',
    detailedExplanation: [
      'Concatenating Strings in a loop of length n using Java `+=` costs O(n²) because each immutable concatenation copies all prior characters; use StringBuilder for O(n)!',
      'Regex basics: ^ (start), $ (end), * (0+), + (1+), ? (0/1 or lazy modifier), \\d (digit), \\w (word), \\s (space), (?:...) non-capturing group.',
      'KMP achieves guaranteed O(n + m) pattern matching using the LPS (Longest Proper Prefix which is also Suffix) table — never moves text pointer backward!',
    ],
    internalWorking: [
      'Rabin-Karp rolling hash computes substring hashes in O(1) slide step; O(n + m) average, O(nm) worst-case with hash collisions.',
    ],
    syntaxOrExamples: [
      'Java String s1 = "SEBI"; String s2 = new String("SEBI");  s1 == s2 is false (pool vs heap!), s1.equals(s2) is true.',
    ],
    keyDistinctions: [
      { termA: 'KMP', termB: 'Rabin-Karp', difference: 'KMP guarantees O(n+m) worst-case via LPS fallback without hashing; Rabin-Karp uses rolling hash (O(n+m) avg, O(nm) worst on collisions) and excels at multi-pattern search.' },
      { termA: 'Java String', termB: 'StringBuilder', difference: 'String is immutable & pooled (concat in loops is O(n²)); StringBuilder is mutable, non-synchronized, and O(n) amortized.' },
      { termA: 'Greedy (.*)', termB: 'Lazy (.*?)', difference: 'Greedy consumes as much text as possible then backtracks; lazy stops at the earliest valid match.' },
    ],
    complexityTable: [
      { operation: 'Naive Pattern Search', time: 'O(nm)', space: 'O(1)' },
      { operation: 'KMP Search (worst)', time: 'O(n + m)', space: 'O(m)' },
      { operation: 'Rabin-Karp (avg / worst)', time: 'O(n+m) / O(nm)', space: 'O(1)' },
    ],
    codeExample: {
      lang: 'java',
      title: 'Java String Interning Trap',
      code: 'String a = "IT";\nString b = "I" + "T";\nString c = new String("IT");\nSystem.out.println((a == b) + " " + (a == c));',
      output: 'true false  (compile-time literal folding vs runtime heap object)',
    },
    numericalOrDryRun: {
      title: 'KMP LPS Array',
      problem: 'Compute LPS array for pattern "ABABAC".',
      steps: ['A→0, AB→0, ABA→1, ABAB→2, ABABA→3, ABABAC→0.'],
      answer: '[0, 0, 1, 2, 3, 0]',
    },
    commonTraps: [
      'Assuming greedy regex `.*` stops at the first delimiter (use `.*?` for lazy match).',
      'Counting the whole string itself as a "proper" prefix in KMP LPS.',
    ],
    miniMcq: {
      question: 'What is the KMP LPS array for the pattern "AAAA"?',
      options: ['A. [0, 1, 2, 3]', 'B. [1, 2, 3, 4]', 'C. [0, 0, 1, 2]', 'D. [0, 1, 1, 2]', 'E. [0, 1, 2, 2]'],
      correct: 'A',
      explanation: 'Proper prefix=suffix lengths: "A"→0, "AA"→1 ("A"), "AAA"→2 ("AA"), "AAAA"→3 ("AAA").',
    },
  },
];
