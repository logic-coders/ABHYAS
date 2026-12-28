/**
 * Lightweight readable math & point-wise explanation formatter.
 * Cleans raw LaTeX delimiters ($...$) and commands (\times, \log, \frac, etc.)
 * into clean Unicode text without heavy client dependencies.
 */
export function formatReadableMath(input: string): string {
  if (!input) return '';
  let s = input;

  // Decode any literal unicode escapes left over from JSON/LLM output (e.g. \u03b5 -> ε)
  s = s.replace(/\\+u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
  // Collapse double-escaped LaTeX backslashes (e.g. \\times -> \times)
  s = s.replace(/\\\\([a-zA-Z]+)/g, '\\$1');

  // Strip block & inline LaTeX dollar delimiters ONLY when the inner expression actually looks like math
  // (protects Bash variables like $APP_MODE/$DB_CONN/$#/$@, shell prompts "$ cmd", and regex anchors "^foo$")
  s = s.replace(/\$\$([\s\S]*?)\$\$/g, '$1');
  s = s.replace(/(?<![A-Za-z0-9\\])\$(?!\s)([^$\n]{1,80}?)(?<!\s)\$(?![A-Za-z0-9_])/g, (full, inner: string) => {
    const trimmed = inner.trim();
    if (!trimmed) return full;
    // Skip regex/shell tokens containing quotes, semicolons, @, #, or starting with ^
    if (/["'@#;:]/.test(trimmed) || /^\^/.test(trimmed)) return full;
    // Skip shell variable pairs separated by prose (e.g. "$APP_MODE, DB: $DB_CONN")
    if (trimmed.includes(', ') && !/\\|[=+\-*/^_()<>]/.test(trimmed)) return full;
    const isMathLike =
      trimmed.includes('\\') ||
      /^[a-zA-Z]$/.test(trimmed) ||
      /^[a-zA-Z0-9_]+\([^)]*\)$/.test(trimmed) || // O(N), T(n), f(x)
      /[=+\-*/^_<>≤≥]/.test(trimmed) ||
      /^[0-9]+(?:\.[0-9]+)?$/.test(trimmed);
    return isMathLike ? inner : full;
  });

  // Unwrap \text{...}, \mathrm{...}, \mathbf{...}, \mathit{...}, \mathcal{...}
  s = s.replace(/\\(?:text|mathrm|mathbf|mathit|operatorname|mathcal)\{([^}]*)\}/g, '$1');

  // Fractions & square roots (single nested pass + outer pass)
  s = s.replace(/\\d?frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1)/($2)');
  s = s.replace(/\\d?frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1)/($2)');
  s = s.replace(/\\sqrt\{([^{}]+)\}/g, '√($1)');
  s = s.replace(/\\overline\{([^{}]+)\}/g, '$1\'');

  // Common LaTeX symbols -> clean Unicode
  const replacements: [RegExp, string][] = [
    [/\\times\b/g, ' × '],
    [/\\cdot\b/g, ' · '],
    [/\\div\b/g, '÷'],
    [/\\pm\b/g, '±'],
    [/\\leq?\b/g, '≤'],
    [/\\geq?\b/g, '≥'],
    [/\\neq?\b/g, '≠'],
    [/\\approx\b/g, '≈'],
    [/\\equiv\b/g, '≡'],
    [/\\infty\b/g, '∞'],
    [/\\sum\b/g, '∑'],
    [/\\prod\b/g, '∏'],
    [/\\int\b/g, '∫'],
    [/\\pi\b/g, 'π'],
    [/\\theta\b/g, 'θ'],
    [/\\Theta\b/g, 'Θ'],
    [/\\Omega\b/g, 'Ω'],
    [/\\omega\b/g, 'ω'],
    [/\\lambda\b/g, 'λ'],
    [/\\mu\b/g, 'μ'],
    [/\\sigma\b/g, 'σ'],
    [/\\alpha\b/g, 'α'],
    [/\\beta\b/g, 'β'],
    [/\\gamma\b/g, 'γ'],
    [/\\delta\b/g, 'δ'],
    [/\\Delta\b/g, 'Δ'],
    [/\\epsilon\b|\\varepsilon\b/g, 'ε'],
    [/\\rightarrow\b|\\to\b/g, '→'],
    [/\\leftarrow\b/g, '←'],
    [/\\Rightarrow\b|\\implies\b/g, '⇒'],
    [/\\Leftrightarrow\b|\\iff\b/g, '⇔'],
    [/\\ldots\b|\\cdots\b|\\dots\b/g, '…'],
    [/\\subseteq\b/g, '⊆'],
    [/\\subset\b/g, '⊂'],
    [/\\supseteq\b/g, '⊇'],
    [/\\in\b/g, '∈'],
    [/\\notin\b/g, '∉'],
    [/\\cup\b/g, '∪'],
    [/\\cap\b/g, '∩'],
    [/\\emptyset\b|\\varnothing\b/g, '∅'],
    [/\\oplus\b/g, '⊕'],
    [/\\neg\b|\\lnot\b/g, '¬'],
    [/\\land\b|\\wedge\b/g, '∧'],
    [/\\lor\b|\\vee\b/g, '∨'],
    [/\\forall\b/g, '∀'],
    [/\\exists\b/g, '∃'],
    [/\\log\b/g, 'log'],
    [/\\ln\b/g, 'ln'],
    [/\\max\b/g, 'max'],
    [/\\min\b/g, 'min'],
    [/\\bmod\b/g, 'mod'],
    [/\\pmod\{([^}]*)\}/g, '(mod $1)'],
    [/\\lceil\b/g, '⌈'],
    [/\\rceil\b/g, '⌉'],
    [/\\lfloor\b/g, '⌊'],
    [/\\rfloor\b/g, '⌋'],
    [/\\left\b|\\right\b/g, ''],
    [/\\\{/g, '{'],
    [/\\\}/g, '}'],
    [/\\_/g, '_'],
    [/\\%/g, '%'],
    [/\\,/g, ' '],
    [/\\;/g, ' '],
    [/\\!/g, ''],
  ];

  for (const [pattern, val] of replacements) {
    s = s.replace(pattern, val);
  }

  // Subscript/superscript braces -> compact clean notation
  s = s.replace(/_\{([^{}]+)\}/g, '_$1');
  s = s.replace(/\^\{([^{}]+)\}/g, '^$1');

  // Convert common math exponents (e.g. N^2, 2^n, O(n^3)) to crisp Unicode superscripts
  const supMap: Record<string, string> = {
    '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴',
    '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
    n: 'ⁿ', k: 'ᵏ', i: 'ⁱ', m: 'ᵐ',
  };
  s = s.replace(/([A-Za-z0-9)\]])\^([0-9]+|[nkim])(?![A-Za-z0-9_])/g, (_, base: string, exp: string) => {
    const converted = exp.split('').map((ch) => supMap[ch] || ch).join('');
    return `${base}${converted}`;
  });

  // Collapse stray backslashes before letters only where escaped accidentally
  s = s.replace(/\s{2,}/g, ' ');
  return s.trim();
}

/**
 * Strips inline markdown backticks for single-line text/previews while cleaning LaTeX math.
 */
export function formatPlainPreviewText(input: string): string {
  if (!input) return '';
  const stripped = input
    .replace(/```[\s\S]*?```/g, '[code snippet]')
    .replace(/`([^`\n]+)`/g, '$1');
  return formatReadableMath(stripped);
}

/**
 * Sanitizes raw LaTeX ($...$, \Theta, \log, etc.) outside triple-backtick fenced code blocks
 * and inline backtick code spans. Safe to run on storage/generation for CS/IT questions containing Bash/SQL code!
 */
export function sanitizeNonCodeMath(input: string): string {
  if (!input) return '';
  const parts = input.split(/(```[\s\S]*?```|`[^`\n]+`)/g);
  return parts
    .map((part) => {
      if ((part.startsWith('```') && part.endsWith('```')) || (part.startsWith('`') && part.endsWith('`'))) {
        return part;
      }
      // Preserve intentional leading/trailing spaces around prose segments between code tokens
      const lead = part.match(/^\s*/)?.[0] || '';
      const trail = part.match(/\s*$/)?.[0] || '';
      const trimmed = part.trim();
      if (!trimmed) return part;
      // Preserve newline structure inside multi-line prose paragraphs
      const cleaned = trimmed
        .split('\n')
        .map((line) => (line.trim() ? formatReadableMath(line) : ''))
        .join('\n');
      return `${lead}${cleaned}${trail}`;
    })
    .join('');
}

export interface ExplanationPoint {
  label?: string;
  content: string;
}

/**
 * Breaks any explanation paragraph or step-tagged text into crisp, readable point-wise items.
 */
export function splitExplanationToPoints(raw: string): ExplanationPoint[] {
  if (!raw || !raw.trim()) return [];
  const cleaned = formatReadableMath(raw.replace(/\r\n/g, '\n'));

  // 1. Split on explicit Step/Point/Why/Note/Formula/Key markers
  const markerRegex =
    /(?=(?:^|\n|\s+)(?:Step\s*\d+|Point\s*\d+|Note|Key\s*Concept|Formula|Concept|Given|Calculation|Derivation|Why\s+other\s+options\s+are\s+wrong|Distractors|Conclusion|Final\s*Answer|Answer|Therefore|Hence)[:\-]\s*)/gi;

  let chunks = cleaned
    .split(markerRegex)
    .map((c) => c.trim())
    .filter(Boolean);

  // Also split explicit bullet/numbered newlines
  const expanded: string[] = [];
  for (const chunk of chunks) {
    const lines = chunk
      .split(/\n+/)
      .map((l) => l.replace(/^[-•*]\s*/, '').trim())
      .filter(Boolean);
    expanded.push(...lines);
  }

  // If still a single giant chunk (> 180 chars), split safely on sentence boundaries
  const finalChunks: string[] = [];
  for (const item of expanded) {
    if (item.length > 180 && !/^(?:Step|Point)\s*\d+:/i.test(item)) {
      const sentences = item
        .replace(/\be\.g\./gi, 'e__g__')
        .replace(/\bi\.e\./gi, 'i__e__')
        .replace(/\bvs\./gi, 'vs__')
        .replace(/\betc\./gi, 'etc__')
        .split(/(?<=[.!?])\s+(?=[A-Z0-9(])/)
        .map((s) =>
          s
            .replace(/e__g__/gi, 'e.g.')
            .replace(/i__e__/gi, 'i.e.')
            .replace(/vs__/gi, 'vs.')
            .replace(/etc__/gi, 'etc.')
            .trim()
        )
        .filter(Boolean);
      finalChunks.push(...sentences);
    } else if (item.length > 140) {
      // Long Step block: keep label on first part, split sub-sentences as distinct points
      const headerMatch = item.match(/^([^:]{3,40}:)\s*([\s\S]+)$/);
      if (headerMatch) {
        const subParts = headerMatch[2]
          .replace(/\be\.g\./gi, 'e__g__')
          .replace(/\bi\.e\./gi, 'i__e__')
          .split(/(?<=[.!?;])\s+(?=[A-Z0-9(])/)
          .map((s) =>
            s
              .replace(/e__g__/gi, 'e.g.')
              .replace(/i__e__/gi, 'i.e.')
              .trim()
          )
          .filter(Boolean);
        subParts.forEach((p, idx) => {
          finalChunks.push(idx === 0 ? `${headerMatch[1]} ${p}` : p);
        });
      } else {
        finalChunks.push(item);
      }
    } else {
      finalChunks.push(item);
    }
  }

  return finalChunks.map((chunk) => {
    const labelMatch = chunk.match(
      /^((?:Step\s*\d+|Point\s*\d+|Note|Key\s*Concept|Formula|Concept|Given|Calculation|Derivation|Why\s+other\s+options\s+are\s+wrong|Distractors|Conclusion|Final\s*Answer|Answer))[:\-]\s*([\s\S]*)$/i
    );
    if (labelMatch) {
      return {
        label: labelMatch[1].trim(),
        content: labelMatch[2].trim(),
      };
    }
    return { content: chunk };
  });
}
