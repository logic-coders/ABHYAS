'use client';

import SebiItStudyHub from '@/components/sebi/SebiItStudyHub';
import { SEBI_P2_TOPICS } from '@/lib/data/sebi-p2-content';

export default function SebiPhase2LearnPage() {
  return (
    <SebiItStudyHub
      moduleKey="p2"
      paperCode="SEBI_P2_P2"
      badge="MODULE 2 · PHASE II – IT PAPER (ADVANCED)"
      heading="Phase II Advanced IT Learning Hub"
      subtitle="Focused strictly on the 2025 objective Phase II IT pattern: Data Structures, Algorithms, OOP behaviour in Java/C++, and String Manipulation &amp; Regex."
      officialNote="Phase II Paper 2 is objective (100 MCQs, A–E, 100M, 180 mins, +1/−0.25, 40% cutoff, 2/3rd weightage). Cross-check the 2026 detailed notification for confirmation."
      topics={SEBI_P2_TOPICS}
    />
  );
}
