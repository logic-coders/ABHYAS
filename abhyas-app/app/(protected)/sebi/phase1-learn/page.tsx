'use client';

import SebiItStudyHub from '@/components/sebi/SebiItStudyHub';
import { SEBI_P1_TOPICS } from '@/lib/data/sebi-p1-content';

export default function SebiPhase1LearnPage() {
  return (
    <SebiItStudyHub
      moduleKey="p1"
      paperCode="SEBI_P1_P2"
      badge="MODULE 1 · PHASE I – IT PAPER"
      heading="Phase I IT Concept &amp; Syllabus Hub"
      subtitle="All 9 official SEBI Grade A Phase I IT subjects — deep definitions, internal working, SQL/code traces, networking numericals, distinctions, and exam traps."
      officialNote="Phase I Paper 2 covers Programming (C/C++/Java), Database Concepts, SQL, Data Analytics (Python/R), Algorithms, Networking, Cyber Security, Data Warehousing, and Shell Programming (50 MCQs, A–E, 100M, 40 mins, +2/−0.5)."
      topics={SEBI_P1_TOPICS}
    />
  );
}
