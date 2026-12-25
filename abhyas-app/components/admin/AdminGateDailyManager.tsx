'use client';

import { useState, useEffect } from 'react';

interface GateQuizLog {
  id: string;
  quizDate: string;
  title: string;
  status: 'GENERATING' | 'PUBLISHED' | 'FAILED';
  totalQuestions: number;
  durationMinutes: number;
  progressValidated?: number;
  failureReason?: string | null;
  publishedAt?: string | null;
  generationStats?: {
    duplicatesRejected?: number;
    invalidRejected?: number;
    replacementsGenerated?: number;
    embeddingDedupActive?: boolean;
    provider?: string;
    byType?: Record<string, number>;
    byDifficulty?: Record<string, number>;
  };
}

export default function AdminGateDailyManager() {
  const [quizzes, setQuizzes] = useState<GateQuizLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [targetDate, setTargetDate] = useState('');
  const [msg, setMsg] = useState<string>('');
  const [err, setErr] = useState<string>('');

  const loadLogs = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/gate/daily-quiz/generate', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load logs');
      setQuizzes(data.quizzes || []);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, []);

  const triggerGenerate = async () => {
    setErr('');
    setMsg('');
    setIsGenerating(true);
    try {
      const res = await fetch('/api/gate/daily-quiz/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(targetDate ? { quizDate: targetDate } : {}),
      });
      const data = await res.json();
      if (!res.ok && res.status !== 202) {
        throw new Error(data.failureReason || data.error || 'Generation failed');
      }
      setMsg(`Quiz ${data.quizDate}: ${data.status} (${data.totalQuestions || data.progressValidated || 0}/80 Qs)`);
      await loadLogs();
    } catch (e: any) {
      setErr(e.message || 'Generation failed');
      await loadLogs();
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="glass-card" style={{ padding: '1.75rem' }}>
      <h2 style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: '0.35rem' }}>
        💻 GATE CS/IT Daily Quiz Generator (80 Qs / 80 Mins)
      </h2>
      <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '1.25rem' }}>
        Generates 80 non-repeating GATE CS/IT questions (64 MCQ + 16 NAT) across all 11 subjects with exact, numeric-skeleton, lexical, and Gemini semantic-embedding deduplication.
      </p>

      <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center', marginBottom: '1.25rem' }}>
        <input
          type="date"
          className="form-input"
          style={{ width: 'auto' }}
          value={targetDate}
          onChange={(e) => setTargetDate(e.target.value)}
        />
        <button type="button" className="btn btn-primary" disabled={isGenerating} onClick={triggerGenerate}>
          {isGenerating ? 'Generating 80 Unique GATE Qs...' : '⚡ Generate / Retry GATE Daily Quiz'}
        </button>
        <button type="button" className="btn btn-secondary" onClick={loadLogs}>
          ↻ Refresh Logs
        </button>
      </div>

      {msg && <div style={{ padding: '0.75rem 1rem', borderRadius: '0.5rem', background: 'rgba(34,197,94,0.14)', color: '#4ade80', marginBottom: '1rem' }}>✅ {msg}</div>}
      {err && <div style={{ padding: '0.75rem 1rem', borderRadius: '0.5rem', background: 'rgba(239,68,68,0.14)', color: '#f87171', marginBottom: '1rem' }}>⚠️ {err}</div>}

      {isLoading ? (
        <p style={{ color: 'var(--text-muted)' }}>Loading generation history...</p>
      ) : quizzes.length === 0 ? (
        <p style={{ color: 'var(--text-muted)' }}>No GATE Daily Quizzes generated yet.</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {quizzes.map((q) => (
            <div key={q.id} style={{ padding: '1rem', borderRadius: '0.65rem', background: 'var(--bg-glass)', border: '1px solid var(--border-subtle)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.35rem' }}>
                <strong>{q.title}</strong>
                <span style={{
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  padding: '0.15rem 0.55rem',
                  borderRadius: '999px',
                  background: q.status === 'PUBLISHED' ? 'rgba(34,197,94,0.18)' : q.status === 'FAILED' ? 'rgba(239,68,68,0.18)' : 'rgba(245,158,11,0.18)',
                  color: q.status === 'PUBLISHED' ? '#4ade80' : q.status === 'FAILED' ? '#f87171' : '#fbbf24',
                }}>
                  {q.status}
                </span>
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                Validated: {q.progressValidated || 0}/{q.totalQuestions} | Dedup rejected: {q.generationStats?.duplicatesRejected ?? 0} | Invalid rejected: {q.generationStats?.invalidRejected ?? 0} | Replacements: {q.generationStats?.replacementsGenerated ?? 0} | Semantic Embedding Dedup: {q.generationStats?.embeddingDedupActive ? 'ON' : 'OFF'}
              </div>
              {q.failureReason && (
                <div style={{ fontSize: '0.8rem', color: '#f87171', marginTop: '0.35rem' }}>
                  Failure reason: {q.failureReason}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
