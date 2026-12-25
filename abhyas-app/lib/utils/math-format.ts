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

  // Strip block & inline dollar delimiters while keeping inner expression
  s = s.replace(/\$\$([\s\S]*?)\$\$/g, '$1');
  s = s.replace(/\$([^$]+)\$/g, '$1');

  // Unwrap \text{...}, \mathrm{...}, \mathbf{...}, \mathit{...}
  s = s.replace(/\\(?:text|mathrm|mathbf|mathit|operatorname)\{([^}]*)\}/g, '$1');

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
    [/\\Rightarrow\b/g, '⇒'],
    [/\\Leftrightarrow\b|\\iff\b/g, '⇔'],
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

  // Collapse stray backslashes before letters only where escaped accidentally
  s = s.replace(/\s{2,}/g, ' ');
  return s.trim();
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
