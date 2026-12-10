// @vitest-environment jsdom
// Testes do renderer por partes: regras de avanço, ponte com falha, erros mostrados pelos hooks
// e variações das telas que o fluxo feliz não percorre.
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import FinalReport from '../../src/components/FinalReport';
import IdeStatus from '../../src/components/IdeStatus';
import RunView from '../../src/components/RunView';
import ScanReport from '../../src/components/ScanReport';
import StepDiagnosisView from '../../src/components/StepDiagnosisView';
import PlanReview from '../../src/components/PlanReview';
import { useAppRun } from '../../src/hooks/useAppRun';
import { useIdeCheck, useScan } from '../../src/hooks/useMachineChecks';
import { useAiSettings, usePlan } from '../../src/hooks/usePlan';
import { useProjectSelection } from '../../src/hooks/useProjectSelection';
import { useStepDiagnosis } from '../../src/hooks/useStepDiagnosis';
import { useWizard } from '../../src/hooks/useWizard';
import { callBridge } from '../../src/services/bridge';
import { logsService } from '../../src/services/setupServices';
import { STEPS } from '../../src/steps';
import { blockerByStep, canAdvanceByStep, describeIdeBlocker, type WizardContext } from '../../src/stepRules';
import { makeIde, makeScan, makeStep, PROJECT_PATH } from '../fixtures';
import { BASIS, installFakeApi, SCAN, SETUP_PLAN } from './fakeApi';

afterEach(cleanup);

const fail = { message: 'Falhou de propósito' };

describe('stepRules', () => {
  const base: WizardContext = {
    project: { path: PROJECT_PATH, name: 'p', isMaven: true }, ide: makeIde(), scan: SCAN,
    plan: { id: 'p', basedOn: BASIS, kind: 'setup', steps: [] }, execution: { planId: 'p', allDone: true },
    run: null, reportReady: false,
  };

  it('libera cada passo só quando a condição dele vale', () => {
    expect(STEPS.map((s) => canAdvanceByStep(s.id, base))).toEqual([true, true, true, true, true, false, false]);
    expect(blockerByStep.projeto({ ...base, project: null })).toBe('Selecione a pasta do projeto.');
    expect(blockerByStep.projeto({ ...base, project: { ...base.project!, isMaven: false } })).toMatch(/pom.xml/);
    expect(blockerByStep.varredura({ ...base, scan: null })).toBe('Clique em Iniciar varredura.');
    expect(blockerByStep.varredura({ ...base, scan: makeScan({ tools: { ...SCAN.tools, sdkman: { version: null, path: null } } }) })).toMatch(/SDKMAN/);
    expect(blockerByStep.plano({ ...base, plan: { ...base.plan!, basedOn: 'outro' } })).toBe('Gere e aprove o plano.');
    expect(blockerByStep.plano({ ...base, scan: null })).toBe('Gere e aprove o plano.');
    expect(blockerByStep.instalacao({ ...base, execution: { planId: 'x', allDone: true } })).toMatch(/Conclua/);
    expect(blockerByStep.validacao({ ...base, reportReady: true })).toBeNull();
  });

  it('descreve o que falta no IntelliJ na ordem certa', () => {
    const ide = (overrides: Partial<ReturnType<typeof makeIde>>) => describeIdeBlocker({ ...base, ide: makeIde(overrides) });
    expect(describeIdeBlocker({ ...base, ide: null })).toBe('Clique em Verificar IntelliJ.');
    expect(ide({ projectPath: '/outro' })).toMatch(/O projeto mudou/);
    expect(ide({ installed: null })).toMatch(/Instale o IntelliJ/);
    expect(ide({ installed: { ...makeIde().installed!, edition: 'community' } })).toMatch(/Community/);
    expect(ide({ supportsMcp: false })).toMatch(/Atualize/);
    expect(ide({ projectOpen: false })).toMatch(/Abra o projeto/);
    expect(ide({ mcp: 'inactive' })).toMatch(/Ative o MCP/);
  });
});

describe('useWizard', () => {
  it('só avança com permissão e só pula para passos já liberados', () => {
    let allowed = false;
    const { result, rerender } = renderHook(() => useWizard(() => allowed));
    act(() => result.current.goNext());
    expect(result.current.current).toBe(0);
    act(() => result.current.goToStep(3));
    expect(result.current.current).toBe(0);
    allowed = true;
    rerender();
    for (let i = 0; i < STEPS.length; i += 1) {
      act(() => result.current.goNext());
    }
    expect(result.current).toMatchObject({ current: 6, isLast: true, completed: true, progress: 100 });
    act(() => result.current.goToStep(2));
    act(() => result.current.goPrev());
    expect(result.current.current).toBe(1);
  });
});

describe('services do renderer', () => {
  it('exceção da ponte vira resultado de erro', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await expect(callBridge(async () => { throw new Error('IPC caiu'); })).resolves.toMatchObject({ ok: false, error: 'bridge' });
    const { api } = installFakeApi();
    await expect(logsService.open()).resolves.toEqual({ ok: true });
    api.selectProject.mockRejectedValueOnce(new Error('x'));
    const { result } = renderHook(() => useProjectSelection());
    await act(() => result.current.select());
    expect(result.current.error).toMatch(/seleção de pasta/);
    api.selectProject.mockResolvedValueOnce(null);
    await act(() => result.current.select());
    expect(result.current.project).toBeNull();
  });
});

describe('hooks mostram os erros do main', () => {
  it('IntelliJ, varredura e configurações', async () => {
    const { api } = installFakeApi();
    api.ide.check.mockResolvedValueOnce({ ok: false, error: 'failed', message: fail.message });
    api.ide.openProject.mockResolvedValueOnce({ ok: false, error: 'not-installed', message: 'Sem IDE' });
    api.scan.run.mockResolvedValueOnce({ ok: false, error: 'failed', message: fail.message });
    const ide = renderHook(() => useIdeCheck()).result;
    const scan = renderHook(() => useScan()).result;
    await act(() => ide.current.check());
    await act(() => scan.current.run());
    expect(ide.current.error).toBe('Falhou de propósito');
    expect(scan.current.error).toBe('Falhou de propósito');
    await act(() => ide.current.openProject());
    expect(ide.current.error).toBe('Sem IDE');
    await act(() => ide.current.openProject());
    expect(ide.current.openedHint).toBe(true);

    api.ai.getSettings.mockRejectedValueOnce(new Error('x'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const ai = renderHook(() => useAiSettings()).result;
    await act(async () => undefined);
    expect(ai.current.error).toMatch(/processo principal/);
    api.ai.saveSettings.mockRejectedValueOnce(new Error('x'));
    await act(() => ai.current.save({ providerId: 'claude', model: '' }));
    expect(ai.current.error).toMatch(/processo principal/);
  });

  it('plano: falha na prévia, na geração e na aprovação', async () => {
    const { api } = installFakeApi();
    const plan = renderHook(() => usePlan('setup')).result;
    api.plan.preview.mockResolvedValueOnce({ ok: false, error: 'missing-context', message: 'Sem contexto' });
    await act(() => plan.current.requestGenerate());
    expect(plan.current.error).toBe('Sem contexto');
    await act(() => plan.current.requestGenerate());
    act(() => plan.current.cancelConsent());
    expect(plan.current.preview).toBeNull();
    await act(() => plan.current.requestGenerate());
    api.plan.generate.mockResolvedValueOnce({ ok: false, error: 'auth', message: 'Chave inválida' });
    await act(() => plan.current.confirmConsent());
    expect(plan.current.error).toBe('Chave inválida');
    await act(() => plan.current.requestGenerate());
    expect(plan.current.plan?.id).toBe(SETUP_PLAN.id);
    api.plan.approve.mockResolvedValueOnce({ ok: false, message: 'Plano velho' });
    await act(() => plan.current.approve());
    expect(plan.current.error).toBe('Plano velho');
  });

  it('diagnóstico do passo: falha na prévia, na geração e na aplicação', async () => {
    const { api } = installFakeApi();
    const diag = renderHook(() => useStepDiagnosis()).result;
    await act(() => diag.current.confirm());
    await act(() => diag.current.apply());
    api.exec.fixPreview.mockResolvedValueOnce({ ok: false, error: 'limit-reached', message: 'Limite' });
    await act(() => diag.current.request('s1'));
    expect(diag.current.error).toBe('Limite');
    await act(() => diag.current.request('s1'));
    act(() => diag.current.cancel());
    api.exec.fixGenerate.mockResolvedValueOnce({ ok: false, error: 'auth', message: 'Chave' });
    await act(() => diag.current.confirm());
    expect(diag.current.error).toBe('Chave');
    await act(() => diag.current.confirm());
    api.exec.fixApply.mockResolvedValueOnce({ ok: false, message: 'Não é o atual' });
    await act(() => diag.current.apply());
    expect(diag.current.error).toBe('Não é o atual');
  });

  it('run: erro ao iniciar volta para parado', async () => {
    const { api } = installFakeApi();
    api.run.start.mockResolvedValueOnce({ ok: false, message: 'Porta ocupada' });
    const run = renderHook(() => useAppRun()).result;
    await act(async () => run.current.start());
    expect(run.current).toMatchObject({ error: 'Porta ocupada', phase: { kind: 'idle' } });
    act(() => { run.current.stopTerminal(); run.current.openUrl('http://localhost'); });
    expect(api.run.openUrl).toHaveBeenCalledWith('http://localhost');
  });
});

describe('variações das telas', () => {
  const noop = () => undefined;

  it('IdeStatus cobre IDE ausente, Community, projeto fechado e MCP inativo', () => {
    const { rerender } = render(<IdeStatus result={makeIde({ installed: null, supportsMcp: false, mcp: 'ide-closed', projectOpen: false })} checking={false} error="Erro X" openedHint onCheck={noop} onOpenProject={noop} />);
    expect(screen.getByText(/Não encontrado/)).toBeTruthy();
    expect(screen.getByText('Não verificado (IDE fechada)')).toBeTruthy();
    expect(screen.getByText('Erro X')).toBeTruthy();
    expect(screen.getByText(/Aguarde o IntelliJ carregar/)).toBeTruthy();
    const others = [{ ...makeIde().installed!, version: '2024.1', edition: 'community' as const }];
    rerender(<IdeStatus result={makeIde({ installed: { ...makeIde().installed!, edition: 'community' }, others, mcp: 'inactive', projectOpen: false, supportsMcp: false })} checking openedHint={false} error={null} onCheck={noop} onOpenProject={noop} />);
    expect(screen.getByText(/Edição Community não suportada/)).toBeTruthy();
    expect(screen.getByText(/Outras instalações: Community 2024.1/)).toBeTruthy();
    expect(screen.getByText(/Enable MCP Server/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Abrir projeto no IntelliJ' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Verificando…' }).hasAttribute('disabled')).toBe(true);
    rerender(<IdeStatus result={makeIde({ mcp: 'unsupported-version' })} checking={false} openedHint={false} error={null} onCheck={noop} onOpenProject={noop} />);
    expect(screen.getByText('Não verificado (versão sem MCP)')).toBeTruthy();
  });

  it('ScanReport sem SDKMAN mostra os comandos e copia', async () => {
    const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('negado'));
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const scan = makeScan({
      jdks: [], wildflys: [], postgres: [], os: { ...SCAN.os, idLike: [] },
      docker: { running: null, userHasAccess: false },
      tools: { ...SCAN.tools, sdkman: { version: null, path: null }, git: { version: null, path: '/usr/bin/git' } },
      errors: [{ item: 'docker', message: 'Docker sem resposta' }],
    });
    render(<ScanReport result={scan} running={false} error="falhou" onRun={noop} />);
    expect(screen.getByText('SDKMAN necessário')).toBeTruthy();
    expect(screen.getByText('Nenhum JDK encontrado')).toBeTruthy();
    expect(screen.getByText('versão desconhecida')).toBeTruthy();
    expect(screen.getByText('Docker sem resposta')).toBeTruthy();
    expect(screen.getByText(/não deu para saber/)).toBeTruthy();
    await act(async () => { fireEvent.click(screen.getAllByRole('button', { name: 'Copiar' })[0]); });
    expect(screen.getByRole('button', { name: 'Copiado' })).toBeTruthy();
    await act(async () => { fireEvent.click(screen.getAllByRole('button', { name: 'Copiar' })[0]); });
    expect(screen.queryByRole('button', { name: 'Copiado' })).toBeNull();
    cleanup();
    render(<ScanReport result={null} running={false} error="falhou" onRun={noop} />);
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
  });

  it('RunView mostra sucesso via compose e terminal', () => {
    const run = (outcome: Parameters<typeof RunView>[0]['run']['outcome']) => ({
      phase: { kind: 'done' as const }, output: [], outcome, runs: 1, error: 'erro do run',
      start: noop, startTerminal: noop, stopTerminal: vi.fn(), openUrl: vi.fn(),
    });
    const terminal = run({ ok: true, url: 'http://localhost:8080/', startedInMs: 1, viaTerminal: true });
    const { rerender } = render(<RunView run={terminal} />);
    fireEvent.click(screen.getByRole('button', { name: 'Abrir no navegador' }));
    fireEvent.click(screen.getByRole('button', { name: 'Parar' }));
    expect(terminal.openUrl).toHaveBeenCalledWith('http://localhost:8080/');
    expect(terminal.stopTerminal).toHaveBeenCalled();
    expect(screen.getByText(/pelo terminal, fora da IDE/)).toBeTruthy();
    rerender(<RunView run={run({ ok: true, url: 'http://localhost:9000/', startedInMs: 1, viaTerminal: false, viaCompose: true })} />);
    expect(screen.getByText(/containers do docker compose/)).toBeTruthy();
    expect(screen.queryByText(/Antes de rodar de novo/)).toBeNull();
    rerender(<RunView run={run({ ok: false, reason: 'timeout', message: 'Demorou', lastLines: ['última linha'], canUseTerminal: false })} />);
    expect(screen.getByText('última linha')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Rodar pelo terminal' })).toBeNull();
  });

  it('FinalReport de falha lista o passo manual sugerido', () => {
    const fixPlan = { ...SETUP_PLAN, kind: 'fix' as const, diagnosis: 'Sem banco', steps: [makeStep('f', 'manual', { instruction: 'Crie o banco' })] };
    render(<FinalReport onOpenLogs={noop} data={{
      outcome: { ok: false, reason: 'http-failed', message: 'Não subiu', lastLines: [], canUseTerminal: false },
      scan: null, setupPlan: { ...SETUP_PLAN }, setupSteps: { 'setup-1': { status: 'failed' } },
      fixPlan, fixApplied: false, elapsedMs: 0,
    }} />);
    expect(screen.getByText('Não subiu')).toBeTruthy();
    expect(screen.getByText('nenhuma')).toBeTruthy();
    expect(screen.getByText('Proposta e não aplicada: Sem banco')).toBeTruthy();
    expect(screen.getByText('Passo manual sugerido: Passo f')).toBeTruthy();
    expect(screen.getByText('1 min')).toBeTruthy();
  });

  it('PlanReview de plano vazio e diagnóstico sem correção automática', () => {
    render(<PlanReview plan={{ ...SETUP_PLAN, steps: [], alreadyOk: [], warnings: [] }} approved={null} dependencyWarnings={{}} busy={false} onToggle={noop} onApprove={noop} />);
    expect(screen.getByText('Ambiente já atende o projeto. Nada a instalar.')).toBeTruthy();
    cleanup();
    const diagnosis = {
      stepId: 's1', preview: null, busy: false, error: 'Erro do diagnóstico',
      plan: { ...SETUP_PLAN, diagnosis: 'Rede instável', steps: [] },
      request: vi.fn(), confirm: vi.fn(), cancel: vi.fn(), toggleStep: vi.fn(), apply: vi.fn(),
    };
    render(<StepDiagnosisView failed={makeStep('s1', 'apt.update')} failures={3} diagnosis={diagnosis} />);
    expect(screen.getByText('Erro do diagnóstico')).toBeTruthy();
    expect(screen.getByText(/Sem correção automática/)).toBeTruthy();
  });
});
