// Peças visuais pequenas reaproveitadas pelos passos: linha de status, log e alerta.
import { useEffect, useRef, type ReactNode } from 'react';
import { CircleAlert, CircleCheck, CircleMinus, CircleX, Info, TriangleAlert, type LucideIcon } from 'lucide-react';
import { Alert as AlertBox, AlertDescription } from '@/components/ui/alert';
import { cn } from '@/lib/utils';

export type CheckTone = 'ok' | 'fail' | 'unknown' | 'warn';

const CHECK_ICONS: Record<CheckTone, { Icon: LucideIcon; className: string }> = {
  ok: { Icon: CircleCheck, className: 'text-success' },
  fail: { Icon: CircleX, className: 'text-destructive' },
  warn: { Icon: TriangleAlert, className: 'text-warning' },
  unknown: { Icon: CircleMinus, className: 'text-muted-foreground' },
};

export function CheckLine({ tone, label, children }: { tone: CheckTone; label: string; children: ReactNode }) {
  const { Icon, className } = CHECK_ICONS[tone];
  return (
    <li className="grid grid-cols-[1.25rem_1fr] items-baseline gap-x-3 gap-y-0.5 rounded-md border bg-card px-3 py-2 text-sm md:grid-cols-[1.25rem_11rem_1fr]">
      <Icon className={cn('size-4 self-center', className)} aria-hidden="true" />
      <span className="text-muted-foreground">{label}</span>
      <span className="col-start-2 break-words md:col-start-auto">{children}</span>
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
    <div
      className="max-h-64 overflow-auto rounded-md border bg-background px-3 py-2 font-mono text-xs text-muted-foreground"
      role="log"
      aria-label={label}
    >
      {lines.map((line, index) => (
        <div key={index} className="break-all whitespace-pre-wrap">{line}</div>
      ))}
      <div ref={end} />
    </div>
  );
}

type AlertTone = 'fail' | 'warn' | 'info';

const ALERT_ICONS: Record<AlertTone, { Icon: LucideIcon; className: string }> = {
  fail: { Icon: CircleAlert, className: '' },
  warn: { Icon: TriangleAlert, className: 'text-warning' },
  info: { Icon: Info, className: '' },
};

export function Alert({ children, tone = 'fail' }: { children: ReactNode; tone?: AlertTone }) {
  const { Icon, className } = ALERT_ICONS[tone];
  return (
    <AlertBox variant={tone === 'fail' ? 'destructive' : 'default'} role={tone === 'fail' ? 'alert' : 'status'} className={className}>
      <Icon aria-hidden="true" />
      <AlertDescription className={cn(tone === 'warn' && 'text-foreground', tone === 'info' && 'text-foreground')}>
        {children}
      </AlertDescription>
    </AlertBox>
  );
}
