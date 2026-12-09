// Relatório final (passo 7): resultado, URL, ferramentas, passos executados, correção e tempo.
import { DONE_STATUSES, type StepStatus } from '../../shared/execution';
import type { ApprovedPlan, GeneratedPlan } from '../../shared/plan';
import type { RunOutcome } from '../../shared/run';
import type { ScanResult } from '../../shared/scan';
import type { StepState } from '../hooks/useExecution';
import { CheckLine } from './feedback';
import { Button } from '@/components/ui/button';

export interface ReportData {
  outcome: RunOutcome;
  scan: ScanResult | null;
  setupPlan: ApprovedPlan | null;
  setupSteps: Record<string, StepState>;
  fixPlan: GeneratedPlan | null;
  fixApplied: boolean;
  elapsedMs: number;
}

function countBy(plan: ApprovedPlan | null, steps: Record<string, StepState>) {
  const counts: Partial<Record<StepStatus, number>> = {};
  plan?.steps.filter((s) => s.enabled).forEach((s) => {
    const status = steps[s.id]?.status ?? 'pending';
    counts[status] = (counts[status] ?? 0) + 1;
  });
  return counts;
}

const minutes = (ms: number) => `${Math.max(1, Math.round(ms / 60_000))} min`;

function FinalReport({ data, onOpenLogs }: { data: ReportData; onOpenLogs: () => void }) {
  const { outcome, scan } = data;
  const counts = countBy(data.setupPlan, data.setupSteps);
  const done = DONE_STATUSES.reduce((total, s) => total + (counts[s] ?? 0), 0);
  const tools = scan ? Object.entries(scan.tools).filter(([, t]) => t.path).map(([id, t]) => `${id} ${t.version ?? ''}`.trim()) : [];
  return (
    <section className="report" aria-label="Relatório final">
      <ul className="checks">
        <CheckLine tone={outcome.ok ? 'ok' : 'fail'} label="Resultado">
          {outcome.ok ? <>Aplicação no ar em <code>{outcome.url}</code></> : outcome.message}
        </CheckLine>
        <CheckLine tone="ok" label="Ferramentas">{tools.join(' · ') || 'nenhuma'}{scan?.jdks.length ? ` · ${scan.jdks.length} JDK(s)` : ''}</CheckLine>
        <CheckLine tone={done === (data.setupPlan?.steps.filter((s) => s.enabled).length ?? 0) ? 'ok' : 'warn'} label="Passos do plano">
          {counts.ok ?? 0} ok · {counts['already-ok'] ?? 0} já estavam ok · {counts.skipped ?? 0} pulados · {counts.failed ?? 0} falhos
        </CheckLine>
        <CheckLine tone={data.fixApplied ? 'ok' : 'unknown'} label="Correção">
          {data.fixPlan ? `${data.fixApplied ? 'Aplicada' : 'Proposta e não aplicada'}: ${data.fixPlan.diagnosis ?? ''}` : 'Nenhuma'}
        </CheckLine>
        <CheckLine tone="ok" label="Tempo total">{minutes(data.elapsedMs)}</CheckLine>
      </ul>
      {!outcome.ok && data.fixPlan && (
        <p className="muted">Passo manual sugerido: {data.fixPlan.steps.filter((s) => s.action === 'manual').map((s) => s.title).join('; ') || 'veja o diagnóstico acima e o log.'}</p>
      )}
      <Button variant="outline" type="button" onClick={onOpenLogs}>Abrir pasta de logs</Button>
    </section>
  );
}

export default FinalReport;
