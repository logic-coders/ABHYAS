import { SebiItStudyTopic } from '@/lib/types/sebi';

/**
 * Module 1: SEBI Grade A – Phase I IT Paper (Paper 2) Learning Repository.
 * Covers ALL 9 officially prescribed subjects with internal working, syntax, diagrams,
 * numericals, code-output examples, distinctions, exam traps, and topic MCQs.
 */
export const SEBI_P1_TOPICS: SebiItStudyTopic[] = [
  {
    slug: 'p1:prog-memory-oop',
    paperCode: 'SEBI_P1_P2',
    subjectCode: 'PROG',
    subjectName: 'Programming Concepts (Java / C / C++)',
    topic: 'Memory, Pointers, Recursion & Control Flow',
    subtopics: ['Stack vs Heap', 'Pointer Arithmetic', 'Storage Classes', 'Recursion Call Stack', 'Pass by Value vs Reference'],
    isOfficialSyllabus: true,
    definitionAndOverview: 'Accounts for ~30% of Phase I IT (15 of 50 Qs). Tests precise execution tracing in C, C++, and Java covering lifetime, scoping, memory segments, pointers, and recursive unwinding.',
    detailedExplanation: [
      'A compiled C/C++ process divides RAM into Text (code), Data/BSS (globals & static variables), Heap (dynamic malloc/new), and Stack (local variables, return addresses, frames).',
      'In Java, all objects live on Heap (managed by Garbage Collector), primitives & references live on thread Stack, and Java is strictly PASS-BY-VALUE (passing a copy of the object reference, never true C++ pass-by-reference).',
      'Pointer arithmetic scales by sizeof(pointed_type): if int* p = 1000 (4-byte int), p + 3 points to 1012, NOT 1003.',
      'Static local variables inside functions retain their value across calls and default to 0 (initialized once in Data/BSS segment).',
    ],
    internalWorking: [
      'Each recursive call pushes a new stack frame containing parameters, locals, and saved instruction pointer; missing or unreachable base cases cause StackOverflowError / segmentation fault.',
      'C++ virtual functions trigger dynamic dispatch via a hidden vptr pointing to the class vtable (runtime lookup), adding 1 pointer per polymorphic object.',
    ],
    syntaxOrExamples: [
      'C storage classes: auto (stack, garbage), register (hint CPU reg), static (persistent, 0-init), extern (linked global).',
      'Java modifiers: final variable (constant ref), final method (no override), final class (no subclass).',
    ],
    diagram: 'Low Addr → [ TEXT | DATA (static/global) | HEAP ↑ ... ↓ STACK ] ← High Addr',
    keyDistinctions: [
      { termA: 'Overloading', termB: 'Overriding', difference: 'Overloading = compile-time (different params, same class); Overriding = runtime (same signature, subclass via vtable/dynamic dispatch).' },
      { termA: 'malloc()', termB: 'calloc()', difference: 'malloc leaves uninitialized garbage bytes; calloc(n, sz) zero-initializes all allocated bytes.' },
    ],
    codeExample: {
      lang: 'c',
      title: 'Static Local + Recursion Trace',
      code: '#include <stdio.h>\nint f(int n) {\n  static int s = 0;\n  if (n <= 0) return s;\n  s += n;\n  return f(n - 2);\n}\nint main() { printf("%d", f(5)); }',
      output: '9  (5 + 3 + 1; static s persists across frames!)',
    },
    numericalOrDryRun: {
      title: 'Pointer Subtraction',
      problem: 'Given double arr[10] starting at 2000 (sizeof(double)=8), evaluate (arr + 7) - (arr + 2).',
      steps: ['addr(arr+7) = 2056; addr(arr+2) = 2016.', 'Pointer subtraction divides byte gap by sizeof(double): (2056 − 2016) / 8 = 5 elements.'],
      answer: '5 (NOT 40!)',
    },
    commonTraps: [
      'Pointer subtraction yields ELEMENT count, not byte difference.',
      'Java String is immutable (String s = "a"; s.concat("b") leaves s as "a" unless reassigned).',
      'Modifying a string literal via char* p = "hi"; p[0] = \'b\'; is undefined behavior in C/C++.',
    ],
    miniMcq: {
      question: 'In Java, which of the following prevents a method from being overridden in a subclass?',
      options: ['A. static', 'B. abstract', 'C. final', 'D. volatile', 'E. transient'],
      correct: 'C',
      explanation: 'final methods cannot be overridden; static methods are hidden (not overridden). volatile/transient relate to concurrency & serialization.',
    },
  },
  {
    slug: 'p1:prog-oop-exceptions',
    paperCode: 'SEBI_P1_P2',
    subjectCode: 'PROG',
    subjectName: 'Programming Concepts (Java / C / C++)',
    topic: 'OOPs, Exceptions, Collections & Concurrency',
    subtopics: ['Constructors/Destructors', 'Virtual Functions', 'Checked vs Unchecked Exceptions', 'Java Collections', 'Garbage Collection'],
    isOfficialSyllabus: true,
    definitionAndOverview: 'Covers inheritance chains, abstract classes vs interfaces, exception try-catch-finally execution order, and core Java Collection behaviors tested via tricky output MCQs.',
    detailedExplanation: [
      'Constructor execution always runs Base → Derived; C++ destructor execution runs Derived → Base (mark base destructors virtual to avoid memory leaks!).',
      'Java finally executes even when try/catch executes a return statement (except System.exit(0) or JVM crash).',
      'HashSet & HashMap rely on hashCode() and equals() contract: if a.equals(b) is true, a.hashCode() MUST equal b.hashCode().',
    ],
    internalWorking: [
      'Java HashMap (Java 8+): array of buckets; collisions form linked lists that treeify into Red-Black Trees when bucket size ≥ 8 and table capacity ≥ 64.',
    ],
    syntaxOrExamples: [
      'try { return 1; } finally { return 2; } → returns 2 (finally overrides pending return!).',
      'Interface methods are implicitly public abstract (plus default/static since Java 8).',
    ],
    keyDistinctions: [
      { termA: 'Abstract Class', termB: 'Interface', difference: 'Abstract class supports instance state & constructors (single inheritance); Interface allows multiple inheritance of type.' },
      { termA: 'Checked Exception', termB: 'Unchecked Exception', difference: 'Checked (IOException, SQLException) enforced at compile-time; Unchecked (NullPointerException, ArithmeticException) extend RuntimeException.' },
    ],
    codeExample: {
      lang: 'java',
      title: 'finally Return Override',
      code: 'static int test() {\n  try { return 10; }\n  finally { return 20; }\n}',
      output: '20',
    },
    numericalOrDryRun: {
      title: 'Destructor Call Order',
      problem: 'Class C extends B extends A. Delete a C object via virtual ~A(). Order?',
      steps: ['Construct: A → B → C.', 'Destruct reverses construction: C → B → A.'],
      answer: '~C(), ~B(), ~A()',
    },
    commonTraps: [
      'Forgetting virtual on a C++ base destructor causes derived destructor to be skipped when deleting through Base*.',
      'Overriding equals() without hashCode() breaks HashSet/HashMap deduplication.',
    ],
    miniMcq: {
      question: 'Which Java Collection allows null keys and maintains NO insertion order?',
      options: ['A. TreeMap', 'B. Hashtable', 'C. ConcurrentHashMap', 'D. HashMap', 'E. ArrayDeque'],
      correct: 'D',
      explanation: 'HashMap allows one null key and multiple null values without order guarantee; Hashtable/ConcurrentHashMap/TreeMap forbid null keys.',
    },
  },
  {
    slug: 'p1:db-normalization-transactions',
    paperCode: 'SEBI_P1_P2',
    subjectCode: 'DB',
    subjectName: 'Database Concepts',
    topic: 'Normalization, Keys, Indexing & Transactions',
    subtopics: ['ER Model & Keys', '1NF / 2NF / 3NF / BCNF', 'Lossless & Dependency Preservation', 'B / B+ Trees', 'ACID, Serializability & 2PL'],
    isOfficialSyllabus: true,
    definitionAndOverview: 'Core relational database theory accounting for 10% (5 Qs) of Phase I IT. Heavy emphasis on normal form classification, candidate keys, conflict serializability, and B+ tree indexing.',
    detailedExplanation: [
      'Candidate Key: minimal superkey uniquely identifying every tuple (compute attribute closure X⁺; if X⁺ = R and no proper subset does, X is a candidate key).',
      '2NF: eliminates partial dependency (non-prime depending on part of a composite key). 3NF: eliminates transitive dependency (for every non-trivial X→A, X is superkey OR A is prime). BCNF: X MUST be superkey.',
      'Conflict Serializability: build precedence graph drawing Ti → Tj for conflicting ops (R-W, W-R, W-W on same data item). Schedule is conflict serializable IFF the graph is acyclic (DAG).',
    ],
    internalWorking: [
      'B+ Trees store ALL data pointers in sorted leaf nodes linked sequentially for O(log n + k) range queries; internal nodes store pure keys/routing pointers, giving much higher fan-out than B-Trees.',
    ],
    syntaxOrExamples: [
      'Lossless binary decomposition R = R1 ∪ R2 holds iff (R1 ∩ R2) is a superkey of R1 OR R2.',
      'Strict 2PL holds all exclusive (X) locks until commit/abort, preventing cascading rollbacks.',
    ],
    diagram: '2PL:  [ Growing Phase (acquire locks) ] → Lock Point → [ Shrinking Phase (release locks) ]',
    keyDistinctions: [
      { termA: '3NF Decomposition', termB: 'BCNF Decomposition', difference: '3NF ALWAYS preserves both lossless join AND dependencies; BCNF guarantees lossless join but may lose dependencies.' },
      { termA: 'Dirty Read', termB: 'Phantom Read', difference: 'Dirty read reads uncommitted write; Phantom read sees newly inserted/deleted rows matching a range query inside the same transaction.' },
    ],
    numericalOrDryRun: {
      title: 'Candidate Key Finding',
      problem: 'R(A,B,C,D) with FDs: AB → C, C → D, D → A. Find all candidate keys.',
      steps: ['B never appears on RHS ⇒ B must be in every key.', 'Check (BC)⁺ = {B,C,D,A} = R! Check (BD)⁺ = {B,D,A,C} = R! Check (AB)⁺ = {A,B,C,D} = R!'],
      answer: 'AB, BC, BD (all 3 are candidate keys)',
    },
    commonTraps: [
      'Forgetting prime attributes (attributes inside ANY candidate key) can appear on the RHS in 3NF.',
      'Checking BCNF using only given FDs without deriving non-trivial implied FDs.',
    ],
    miniMcq: {
      question: 'Which ANSI SQL-92 isolation level prevents Dirty Reads and Non-Repeatable Reads, while still permitting Phantom Reads?',
      options: ['A. READ UNCOMMITTED', 'B. READ COMMITTED', 'C. REPEATABLE READ', 'D. SERIALIZABLE', 'E. CHAOS'],
      correct: 'C',
      explanation: 'ANSI SQL-92 defines REPEATABLE READ as eliminating dirty and non-repeatable reads, while only SERIALIZABLE guarantees freedom from phantoms.',
    },
  },
  {
    slug: 'p1:sql-queries',
    paperCode: 'SEBI_P1_P2',
    subjectCode: 'SQL',
    subjectName: 'SQL Queries',
    topic: 'Joins, Aggregates, Subqueries, NULL & Set Ops',
    subtopics: ['DDL vs DML vs DCL vs TCL', 'Execution Order', 'GROUP BY / HAVING', 'Joins & NULL Semantics', 'EXISTS vs IN'],
    isOfficialSyllabus: true,
    definitionAndOverview: '10% weightage (5 Qs) testing exact SQL query output, NULL edge cases, row counts across joins, and subtle differences between WHERE/HAVING, DELETE/TRUNCATE/DROP, and UNION/UNION ALL.',
    detailedExplanation: [
      'Logical SQL Execution Order: FROM/JOIN → WHERE → GROUP BY → HAVING → SELECT → DISTINCT → ORDER BY → LIMIT/OFFSET.',
      'COUNT(*) counts all rows including NULLs; COUNT(col) ignores NULLs. SUM/AVG ignore NULLs.',
      'NOT IN (subquery) returns ZERO rows if the subquery emits even ONE NULL! Use NOT EXISTS to avoid the NULL trap.',
    ],
    internalWorking: [
      'UNION sorts/hashes to eliminate duplicate rows (slower); UNION ALL concatenates directly retaining duplicates (faster).',
      'Self-join matches a table against itself (e.g., employee.manager_id = manager.emp_id).',
    ],
    syntaxOrExamples: [
      'Second highest salary: SELECT MAX(sal) FROM emp WHERE sal < (SELECT MAX(sal) FROM emp);',
      'HAVING filters aggregated groups: SELECT dept, COUNT(*) FROM emp GROUP BY dept HAVING COUNT(*) > 5;',
    ],
    keyDistinctions: [
      { termA: 'DELETE', termB: 'TRUNCATE', difference: 'DELETE is DML (row-by-row, WHERE allowed, rollbackable); TRUNCATE is DDL (deallocates pages, resets identity, no WHERE).' },
      { termA: 'WHERE', termB: 'HAVING', difference: 'WHERE filters individual rows BEFORE grouping (no aggregates); HAVING filters groups AFTER GROUP BY.' },
    ],
    codeExample: {
      lang: 'sql',
      title: 'NULL-Safe NOT IN Trap',
      code: 'SELECT name FROM emp WHERE id NOT IN (1, 2, NULL);',
      output: '0 rows! (id != NULL evaluates to UNKNOWN)',
    },
    numericalOrDryRun: {
      title: 'Join Cardinality',
      problem: 'Table A has 3 rows with key {1, 1, 2}; Table B has 2 rows with key {1, 3}. Inner Join vs Left Join row count?',
      steps: ['Inner Join matches key 1: 2 × 1 = 2 rows.', 'Left Join adds unmatched row {2} from A: 2 + 1 = 3 rows.'],
      answer: 'Inner = 2 rows; Left = 3 rows',
    },
    commonTraps: [
      'Using column aliases defined in SELECT inside WHERE (WHERE runs before SELECT!).',
      'Assuming AVG(col) divides by total rows when NULLs exist (it divides by non-NULL count only).',
    ],
    miniMcq: {
      question: 'If Table T contains values [10, NULL, 20, NULL], what does SELECT AVG(x) FROM T return?',
      options: ['A. 7.5', 'B. 10', 'C. 15', 'D. NULL', 'E. 30'],
      correct: 'C',
      explanation: 'Aggregate functions ignore NULLs: AVG = (10 + 20) / 2 = 15 (not 30/4 = 7.5).',
    },
  },
  {
    slug: 'p1:python-r-analytics',
    paperCode: 'SEBI_P1_P2',
    subjectCode: 'PYR',
    subjectName: 'Data Analytics Languages (Python / R)',
    topic: 'Python Core, Pandas/NumPy & R Essentials',
    subtopics: ['Mutability & Slicing', 'Comprehensions & Generators', 'Regex', 'Pandas DataFrames', 'R Vectors, Factors & apply()'],
    isOfficialSyllabus: true,
    definitionAndOverview: '10% weightage (5 Qs). Tests output prediction of Python list aliasing, slicing, default mutable arguments, Pandas operations, and R vector recycling / 1-based indexing.',
    detailedExplanation: [
      'Python mutable types: list, dict, set, bytearray. Immutable: int, float, str, tuple, frozenset. Tuples containing a list still allow mutating that inner list!',
      'Default mutable args like def f(x=[]): bind ONCE at function definition, persisting state across calls.',
      'R uses 1-based indexing (unlike Python’s 0-based!), atomic vectors (c()), categorical factors, and vectorized recycling when lengths divide evenly.',
    ],
    internalWorking: [
      'Python slicing a[start:stop:step] creates a shallow copy; reverse list with a[::-1].',
      'Generators (yield) evaluate lazily using O(1) memory instead of materializing full lists.',
    ],
    syntaxOrExamples: [
      'Pandas: df.iloc[0:2] (position exclusive stop) vs df.loc[0:2] (label inclusive stop!).',
      'R: sapply(list, mean) simplifies output to vector/matrix; lapply always returns a list.',
    ],
    keyDistinctions: [
      { termA: 'is', termB: '==', difference: '`is` checks object identity (memory id); `==` checks value equality.' },
      { termA: 'df.loc', termB: 'df.iloc', difference: 'loc is label-based (stop INCLUSIVE); iloc is integer-position-based (stop EXCLUSIVE).' },
    ],
    codeExample: {
      lang: 'python',
      title: 'Mutable Default Argument Trap',
      code: 'def add(x, buf=[]):\n    buf.append(x)\n    return buf\nprint(add(1), add(2))',
      output: '[1, 2] [1, 2]  (both share the exact same list!)',
    },
    numericalOrDryRun: {
      title: 'Negative Step Slicing',
      problem: 'Evaluate s = "SEBI2026"; print(s[1:6:2])',
      steps: ['Indices 1, 3, 5 → E, I, 0.'],
      answer: '"EI0"',
    },
    commonTraps: [
      'R indexing starts at 1, and R negative index vec[-2] DROPS element 2 (does NOT index from end like Python!).',
      'Assigning b = a on a Python list aliases both names to the same object; use b = a.copy().',
    ],
    miniMcq: {
      question: 'In R, given v <- c(10, 20, 30, 40), what does v[-2] return?',
      options: ['A. 30', 'B. 20', 'C. c(10, 30, 40)', 'D. NA', 'E. Error'],
      correct: 'C',
      explanation: 'In R, negative indices EXCLUDE the specified position (1-based), returning c(10, 30, 40).',
    },
  },
  {
    slug: 'p1:algorithms-core',
    paperCode: 'SEBI_P1_P2',
    subjectCode: 'ALGO',
    subjectName: 'Algorithms for Problem Solving',
    topic: 'Complexity, Sorting, Greedy, DP & Graph Algorithms',
    subtopics: ['Asymptotics & Master Theorem', 'Sorting Stability & Bounds', 'Greedy vs DP', 'Shortest Paths & MST'],
    isOfficialSyllabus: true,
    definitionAndOverview: '10% weightage (5 Qs) in Phase I covering recurrence analysis, sorting properties, Dijkstra vs Bellman-Ford, Prim vs Kruskal, and optimal substructure.',
    detailedExplanation: [
      'Master Theorem T(n) = aT(n/b) + f(n): compare f(n) against n^(log_b a).',
      'Stable comparison sorts: Insertion, Bubble, Merge, TimSort. Unstable: QuickSort, HeapSort, SelectionSort.',
      'Dijkstra (O((V+E) log V)) requires non-negative edge weights; Bellman-Ford (O(VE)) supports negative edges and detects negative cycles.',
    ],
    internalWorking: [
      'Floyd’s Build-Heap runs bottom-up in O(n), NOT O(n log n), because half the nodes are leaves needing 0 swaps.',
    ],
    syntaxOrExamples: [
      'Fractional Knapsack → Greedy works (optimal). 0/1 Knapsack → Greedy FAILS, use DP O(nW).',
    ],
    keyDistinctions: [
      { termA: 'Prim MST', termB: 'Kruskal MST', difference: 'Prim grows 1 connected tree (good for dense graphs); Kruskal sorts edges + DSU (good for sparse graphs).' },
    ],
    numericalOrDryRun: {
      title: 'Master Theorem',
      problem: 'Solve T(n) = 2T(n/2) + n.',
      steps: ['a=2, b=2 ⇒ n^(log_2 2) = n^1.', 'f(n) = Θ(n) matches Case 2 (k=0) ⇒ Θ(n log n).'],
      answer: 'Θ(n log n)',
    },
    commonTraps: [
      'Using Dijkstra on graphs with negative edge weights.',
      'Claiming QuickSort is always O(n log n) — sorted input with naive pivot degrades to O(n²).',
    ],
    miniMcq: {
      question: 'Which sorting algorithm guarantees O(n log n) worst-case time AND O(1) auxiliary space?',
      options: ['A. Merge Sort', 'B. Quick Sort', 'C. Heap Sort', 'D. Counting Sort', 'E. Insertion Sort'],
      correct: 'C',
      explanation: 'Heap Sort is O(n log n) worst-case and in-place O(1) extra space (Merge uses O(n); Quick worst-case is O(n²)).',
    },
  },
  {
    slug: 'p1:networking',
    paperCode: 'SEBI_P1_P2',
    subjectCode: 'NET',
    subjectName: 'Networking Concepts',
    topic: 'OSI/TCP-IP, CIDR Subnetting, Routing & Protocols',
    subtopics: ['OSI vs TCP/IP', 'CIDR & VLSM', 'TCP vs UDP', 'Ports & App Protocols', 'Flow Control'],
    isOfficialSyllabus: true,
    definitionAndOverview: '10% weightage (5 Qs) covering layer devices, CIDR subnet math, TCP handshake/congestion control, and key port numbers.',
    detailedExplanation: [
      'OSI Layers: Physical(1: Hub/Repeater) → Data Link(2: Switch/Bridge, MAC/CRC) → Network(3: Router, IP/ICMP) → Transport(4: TCP/UDP, Ports) → Session(5) → Presentation(6) → Application(7).',
      'IPv4 /n CIDR prefix yields 2^(32−n) total addresses and 2^(32−n) − 2 usable host addresses (subtract network & broadcast).',
      'Key ports: FTP(20/21), SSH(22), Telnet(23), SMTP(25), DNS(53), HTTP(80), POP3(110), IMAP(143), HTTPS(443).',
    ],
    internalWorking: [
      'TCP 3-way handshake: SYN → SYN-ACK → ACK. Congestion control uses Slow Start (exponential), Congestion Avoidance (AIMD linear), Fast Retransmit (3 dup ACKs).',
    ],
    syntaxOrExamples: [
      '192.168.10.0/26 ⇒ block size 64, 62 usable hosts (subnets: .0, .64, .128, .192).',
    ],
    keyDistinctions: [
      { termA: 'RIP', termB: 'OSPF', difference: 'RIP = Distance Vector (Bellman-Ford, max 15 hops); OSPF = Link State (Dijkstra, fast convergence).' },
      { termA: 'Switch', termB: 'Router', difference: 'Switch forwards L2 frames via MAC table (breaks collision domains); Router forwards L3 packets via IP (breaks broadcast domains).' },
    ],
    numericalOrDryRun: {
      title: 'CIDR Usable Hosts',
      problem: 'Find usable host count and subnet mask for /27.',
      steps: ['Host bits = 32 − 27 = 5.', 'Usable = 2^5 − 2 = 30. Mask = 255.255.255.224.'],
      answer: '30 usable hosts; 255.255.255.224',
    },
    commonTraps: [
      'Forgetting to subtract 2 (network & broadcast) for usable IPv4 hosts.',
      'Placing ARP strictly at L2 without noting it resolves L3 IP → L2 MAC.',
    ],
    miniMcq: {
      question: 'Which protocol is used by the ping utility to test host reachability?',
      options: ['A. ARP', 'B. ICMP', 'C. IGMP', 'D. SMTP', 'E. SNMP'],
      correct: 'B',
      explanation: 'ping uses ICMP Echo Request and Echo Reply messages at the Network Layer.',
    },
  },
  {
    slug: 'p1:cyber-security',
    paperCode: 'SEBI_P1_P2',
    subjectCode: 'SEC',
    subjectName: 'Information & Cyber Security',
    topic: 'Cryptography, PKI, TLS, OWASP Top 10 & Defenses',
    subtopics: ['CIA Triad', 'AES vs RSA', 'Digital Signatures & PKI', 'TLS/IPSec/VPN', 'OWASP (SQLi/XSS/CSRF/SSRF)'],
    isOfficialSyllabus: true,
    definitionAndOverview: '10% weightage (5 Qs). Covers symmetric vs asymmetric cryptography, hashing/signatures, network defenses (DMZ/IDS/IPS/SIEM), and web vulnerabilities.',
    detailedExplanation: [
      'Symmetric (AES, DES, ChaCha20): same key, fast bulk encryption. Asymmetric (RSA, ECC, Diffie-Hellman): public/private key pair, slower, solves key exchange & signatures.',
      'Digital Signature: sender hashes message → encrypts hash with sender’s PRIVATE key (provides Integrity + Authentication + Non-repudiation).',
      'OWASP Top 10 classics: SQLi (prevent via parameterized prepared statements), XSS (output encoding/CSP), CSRF (anti-CSRF token/SameSite cookies), SSRF (allowlist outbound destinations).',
    ],
    internalWorking: [
      'TLS handshake uses asymmetric PKI/ECDHE to authenticate & agree on session keys, then switches to fast symmetric AES-GCM for traffic encryption.',
    ],
    syntaxOrExamples: [
      'Encryption for confidentiality → encrypt with RECIPIENT’S PUBLIC key. Digital signature → sign with SENDER’S PRIVATE key.',
    ],
    keyDistinctions: [
      { termA: 'IDS', termB: 'IPS', difference: 'IDS passively detects & alerts out-of-band; IPS sits inline and actively blocks malicious traffic.' },
      { termA: 'Hashing (SHA-256)', termB: 'Encryption (AES)', difference: 'Hashing is irreversible one-way integrity check; Encryption is reversible with a key for confidentiality.' },
    ],
    numericalOrDryRun: {
      title: 'Symmetric Keys Count',
      problem: 'How many secret keys are required for n=10 users to communicate privately pairwise using symmetric crypto?',
      steps: ['Formula = n(n − 1) / 2 = 10 × 9 / 2 = 45.'],
      answer: '45 keys (vs only 20 keys with asymmetric PKI!)',
    },
    commonTraps: [
      'Confusing hashing with encryption — SHA-256 cannot be "decrypted".',
      'Signing with recipient’s public key instead of sender’s private key.',
    ],
    miniMcq: {
      question: 'Which property is NOT guaranteed by a pure SHA-256 hash without a secret key or signature?',
      options: ['A. Fixed output length', 'B. Pre-image resistance', 'C. Collision resistance', 'D. Confidentiality of input recovery via decryption key', 'E. Non-repudiation'],
      correct: 'E',
      explanation: 'Anyone can recompute a plain SHA-256 hash; non-repudiation requires asymmetric digital signatures.',
    },
  },
  {
    slug: 'p1:data-warehousing',
    paperCode: 'SEBI_P1_P2',
    subjectCode: 'DW',
    subjectName: 'Data Warehousing',
    topic: 'OLAP, Star/Snowflake Schemas, ETL & SCD Types',
    subtopics: ['OLTP vs OLAP', 'Star vs Snowflake vs Galaxy', 'ETL vs ELT', 'SCD Types 1/2/3', 'Cube Operations'],
    isOfficialSyllabus: true,
    definitionAndOverview: '5% weightage (2–3 Qs alternating with Shell). Focuses on dimensional modeling, slowly changing dimensions, and OLAP cube operations.',
    detailedExplanation: [
      'OLTP: normalized (3NF), high-concurrency short writes, current operational data. OLAP: denormalized, complex read-heavy aggregations, historical time-variant data.',
      'Star Schema: central Fact table linked directly to denormalized Dimension tables (faster joins). Snowflake Schema: normalizes dimensions into sub-tables (less redundancy, more joins).',
      'SCD Type 1: overwrite (no history). SCD Type 2: add new row with start/end dates & current flag (full history!). SCD Type 3: add "previous_value" column (limited 1-step history).',
    ],
    internalWorking: [
      'OLAP ops: Roll-up (summarize up hierarchy, e.g. Day→Month), Drill-down (finer grain), Slice (fix 1 dim), Dice (sub-cube over multiple dims), Pivot (rotate axes).',
    ],
    syntaxOrExamples: [
      'Fact tables store numeric additive measures (sales_amount, qty) + foreign keys to dimensions; surrogate keys insulate DW from source-key changes.',
    ],
    keyDistinctions: [
      { termA: 'Inmon (Top-Down)', termB: 'Kimball (Bottom-Up)', difference: 'Inmon builds normalized enterprise DW first then data marts; Kimball builds dimensional data marts first conforming via bus matrix.' },
    ],
    numericalOrDryRun: {
      title: 'SCD Selection',
      problem: 'A brokerage must audit EVERY historical city change of a customer for regulatory compliance. Which SCD type?',
      steps: ['Type 1 loses history; Type 3 keeps only 1 previous value; Type 2 keeps full history via versioned rows.'],
      answer: 'SCD Type 2',
    },
    commonTraps: [
      'Confusing Roll-up (aggregation up hierarchy) with Drill-down (more detail).',
    ],
    miniMcq: {
      question: 'Which OLAP operation selects a single value for one dimension to yield a lower-dimensional sub-cube?',
      options: ['A. Roll-up', 'B. Drill-down', 'C. Slice', 'D. Dice', 'E. Pivot'],
      correct: 'C',
      explanation: 'Slice fixes a single dimension (e.g. Year = 2026); Dice applies range filters across multiple dimensions.',
    },
  },
  {
    slug: 'p1:shell-programming',
    paperCode: 'SEBI_P1_P2',
    subjectCode: 'SHELL',
    subjectName: 'Shell Programming (Linux / Bash)',
    topic: 'Permissions, Pipes, grep/awk/sed, Bash & Cron',
    subtopics: ['chmod / umask', 'Links (Hard vs Soft)', 'Pipes & Redirection', 'grep/awk/sed', 'Positional Parameters & Exit Codes'],
    isOfficialSyllabus: true,
    definitionAndOverview: '5% weightage (2–3 Qs alternating with DW). Tests octal permissions, stdout/stderr redirection, text utilities, Bash special variables, and cron scheduling.',
    detailedExplanation: [
      'Octal permissions: r=4, w=2, x=1 (e.g., chmod 750 = rwxr-x---). umask subtracts default bits (files start at 666, dirs at 777; umask 022 → 644 files / 755 dirs).',
      'Hard link shares the exact same inode (survives original deletion, same filesystem only); Soft/Symbolic link points to path string (breaks if target deleted, spans filesystems).',
      'Bash special vars: $0 (script name), $1..$n (args), $# (arg count), $? (last exit code; 0=success!), $@ (all args), $$ (current PID).',
    ],
    internalWorking: [
      'cmd > out.txt 2>&1 redirects stdout to out.txt FIRST, then redirects stderr (fd 2) to the same destination as fd 1.',
    ],
    syntaxOrExamples: [
      'grep -i "error" app.log | wc -l  → count case-insensitive error lines.',
      'cron: "30 5 * * 1-5" → 5:30 AM Mon–Fri.',
    ],
    keyDistinctions: [
      { termA: '>', termB: '>>', difference: '> truncates/overwrites file; >> appends to end of file.' },
    ],
    numericalOrDryRun: {
      title: 'umask Calculation',
      problem: 'If umask is 027, what permissions do newly created files and directories get?',
      steps: ['Files: 666 − 027 (bit-mask clear) → 640 (rw-r-----).', 'Dirs: 777 − 027 → 750 (rwxr-x---).'],
      answer: 'Files: 640; Directories: 750',
    },
    commonTraps: [
      'In Bash, exit code 0 means SUCCESS (opposite of C boolean false!).',
      'Putting 2>&1 BEFORE > file.txt sends stderr to terminal instead of file.txt.',
    ],
    miniMcq: {
      question: 'In Bash, which variable stores the exit status of the most recently executed command?',
      options: ['A. $!', 'B. $$', 'C. $#', 'D. $?', 'E. $@'],
      correct: 'D',
      explanation: '$? holds last exit status (0=success). $$ is current PID, $# is arg count, $! is last background PID.',
    },
  },
];
