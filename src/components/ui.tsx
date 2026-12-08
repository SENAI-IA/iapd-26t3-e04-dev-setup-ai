// Peças visuais pequenas reaproveitadas pelos passos: linha de status, log e alerta.
import { useEffect, useRef, type ReactNode } from 'react';

export type CheckTone = 'ok' | 'fail' | 'unknown' | 'warn';

const ICONS: Record<CheckTone, string> = { ok: '✓', fail: '✗', unknown: '—', warn: '⚠' };

export function CheckLine({ tone, label, children }: { tone: CheckTone; label: string; children: ReactNode }) {
  return (
    <li className={`check check--${tone}`}>
      <span className="check__icon" aria-hidden="true">{ICONS[tone]}</span>
      <span className="check__label">{label}</span>
      <span className="check__text">{children}</span>
    </li>
  );
}

// Log com rolagem automática para a última linha.
export function LogPanel({ lines, label }: { lines: string[]; label: string }) {
  const end = useRef<HTMLDivElement>(null);
  // Rolagem é efeito de DOM: acompanha cada linha nova.
  useEffect(() => end.current?.scrollIntoView({ block: 'nearest' }), [lines.length]);
  if (lines.length === 0) {
    return null;
  }
  return (
    <div className="log" role="log" aria-label={label}>
      {lines.map((line, index) => (
        <div key={index} className="log__line">{line}</div>
      ))}
      <div ref={end} />
    </div>
  );
}

export function Alert({ children, tone = 'fail' }: { children: ReactNode; tone?: 'fail' | 'warn' | 'info' }) {
  return <p className={`alert alert--${tone}`} role={tone === 'fail' ? 'alert' : 'status'}>{children}</p>;
}
