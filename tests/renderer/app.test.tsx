// @vitest-environment jsdom
// Teste do renderer de ponta a ponta: percorre os 7 passos do wizard com a API window.devSetup falsa,
// como o dev faria clicando na tela.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import App from '../../src/App';
import { FIX_PLAN, installFakeApi } from './fakeApi';

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const click = async (name: string | RegExp) => {
  await act(async () => {
    fireEvent.click(button(name));
  });
};

afterEach(cleanup);

describe('App: fluxo completo do wizard', () => {
  it('vai do projeto ao relatório final', async () => {
    const { api, emitExec, emitRun } = installFakeApi();
    await act(async () => {
      render(<App />);
    });

    // 1. Projeto
    expect(screen.getByText('Selecione a pasta do projeto.')).toBeTruthy();
    expect(button('Avançar').hasAttribute('disabled')).toBe(true);
    await click('Selecionar pasta do projeto');
    expect(screen.getByText(/pom.xml encontrado/)).toBeTruthy();
    expect(screen.getByText('Electron 33.2.1')).toBeTruthy();
    await click('Avançar');

    // 2. IntelliJ
    expect(screen.getByText('Clique em Verificar IntelliJ.')).toBeTruthy();
    await click('Verificar IntelliJ');
    expect(screen.getByText('IntelliJ IDEA Ultimate 2025.2 (instalação manual)')).toBeTruthy();
    expect(screen.getByText('MCP Server ativo')).toBeTruthy();
    await click('Avançar');

    // 3. Varredura
    await click('Iniciar varredura');
    expect(screen.getByText(/Ubuntu 24.04/)).toBeTruthy();
    expect(screen.getByText(/5432 em uso/)).toBeTruthy();
    await click('Avançar');

    // 4. Plano: salvar provedor, consentimento, revisão e aprovação
    await click('Salvar');
    expect(api.ai.saveSettings).toHaveBeenCalledWith({ providerId: 'gemini', model: '', apiKey: undefined });
    await click('Gerar plano');
    expect(screen.getByText('Dados enviados para Google Gemini (tier gratuito)')).toBeTruthy();
    expect(screen.getByText(/2 trecho\(s\)/)).toBeTruthy();
    await click('Ver dados enviados');
    expect(screen.getByText('conteúdo enviado')).toBeTruthy();
    await click('Enviar');
    expect(api.plan.generate).toHaveBeenCalled();
    const [firstStep] = screen.getAllByRole('checkbox');
    await act(async () => { fireEvent.click(firstStep); });
    expect(screen.getByText('Depende de um passo desmarcado: "Passo setup-1".')).toBeTruthy();
    await act(async () => { fireEvent.click(firstStep); });
    expect(screen.queryByText(/Depende de um passo desmarcado/)).toBeNull();
    expect(screen.getByText('Já está ok (1)')).toBeTruthy();
    await click('Aprovar plano');
    expect(api.plan.approve).toHaveBeenCalledWith('plan-setup', ['setup-1', 'setup-2', 'setup-3']);
    expect(button('Plano aprovado')).toBeTruthy();
    await click('Avançar');

    // 5. Instalação: saída, sudo, confirmação manual, .env, falhas, diagnóstico e fim
    await click('Iniciar instalação');
    expect(api.exec.start).toHaveBeenCalledWith('plan-setup');
    await emitExec(
      { type: 'status', stepId: 'setup-1', status: 'running' },
      { type: 'output', stepId: 'setup-1', line: 'Baixando java' },
      { type: 'sudo-notice', stepId: 'setup-1', command: 'apt-get install -y git' },
      { type: 'output', stepId: 'outro-plano', line: 'ignorada' },
    );
    expect(screen.getByText('Baixando java')).toBeTruthy();
    expect(screen.queryByText('ignorada')).toBeNull();
    expect(screen.getByText('apt-get install -y git')).toBeTruthy();
    await click('Cancelar');
    expect(api.exec.cancel).toHaveBeenCalled();

    await emitExec(
      { type: 'status', stepId: 'setup-1', status: 'ok' },
      { type: 'status', stepId: 'setup-2', status: 'waiting-user' },
      { type: 'need-confirm', stepId: 'setup-2', instruction: 'Configure o JDK no IntelliJ' },
    );
    await click('Feito');
    expect(api.exec.confirm).toHaveBeenCalledWith('setup-2');

    await emitExec({ type: 'need-env', stepId: 'setup-2', fields: [{ key: 'DB_PASSWORD', secret: true, defaultValue: null }] });
    await act(async () => { fireEvent.change(screen.getByLabelText('DB_PASSWORD'), { target: { value: 's3nha' } }); });
    await click('Gravar .env');
    expect(api.exec.submitEnv).toHaveBeenCalledWith('setup-2', { DB_PASSWORD: 's3nha' });

    await emitExec({ type: 'status', stepId: 'setup-2', status: 'ok' }, { type: 'status', stepId: 'setup-3', status: 'failed', message: 'código 100' });
    expect(screen.getByText(/Falhou 1x/)).toBeTruthy();
    await click('Reexecutar este passo');
    expect(api.exec.retry).toHaveBeenCalledWith('setup-3');
    await emitExec({ type: 'status', stepId: 'setup-3', status: 'running' }, { type: 'status', stepId: 'setup-3', status: 'failed' });
    await emitExec({ type: 'status', stepId: 'setup-3', status: 'running' }, { type: 'status', stepId: 'setup-3', status: 'failed' });
    await click('Diagnosticar com IA');
    expect(api.exec.fixPreview).toHaveBeenCalledWith('setup-3');
    await click('Enviar');
    expect(screen.getByText('Diagnóstico: Falta o curl.')).toBeTruthy();
    expect(screen.getByText('Talvez precise de proxy.')).toBeTruthy();
    await act(async () => { fireEvent.click(screen.getAllByRole('checkbox')[0]); });
    await act(async () => { fireEvent.click(screen.getAllByRole('checkbox')[0]); });
    await click('Aplicar correção e tentar de novo');
    expect(api.exec.fixApply).toHaveBeenCalledWith('plan-stepfix', ['sfix1-1']);

    const fixStep = { ...FIX_PLAN.steps[0], id: 'sfix1-1', title: 'Instalar curl' };
    await emitExec(
      { type: 'steps-added', planId: 'plan-setup', beforeStepId: 'setup-3', steps: [fixStep] },
      { type: 'status', stepId: 'sfix1-1', status: 'ok' },
      { type: 'status', stepId: 'setup-3', status: 'ok' },
      { type: 'finished', planId: 'plan-setup', allDone: true },
    );
    expect(screen.getByText('Instalar curl')).toBeTruthy();
    expect(screen.getByText('Todos os passos marcados terminaram.')).toBeTruthy();
    await click('Abrir pasta de logs');
    expect(api.openLogs).toHaveBeenCalled();
    await click('Avançar');

    // 6. Rodar no IntelliJ: falha com opção de terminal
    await click('Rodar no IntelliJ');
    await emitRun({ type: 'waiting-ide-confirm' });
    expect(screen.getByText('Confirme a execução no IntelliJ, se a IDE pedir.')).toBeTruthy();
    await emitRun({ type: 'output', line: 'WFLYSRV0049: iniciando' });
    expect(screen.getByText(/Subindo a aplicação/)).toBeTruthy();
    await emitRun({ type: 'waiting-port-free', port: 8080 });
    expect(screen.getByText(/porta 8080 ainda está ocupada/)).toBeTruthy();
    await emitRun({ type: 'probing', url: 'http://localhost:8080/app', attempt: 2 });
    expect(screen.getByText('Verificando http://localhost:8080/app (tentativa 2 de 3)…')).toBeTruthy();
    await emitRun({ type: 'outcome', outcome: { ok: false, reason: 'http-failed', message: 'Não respondeu', lastLines: ['x'], canUseTerminal: true } });
    expect(screen.getByText('✗ Não respondeu')).toBeTruthy();
    await click('Rodar pelo terminal');
    expect(api.run.startTerminal).toHaveBeenCalled();
    await emitRun({ type: 'outcome', outcome: { ok: false, reason: 'exited', message: 'Saiu', lastLines: [], canUseTerminal: true } });
    await click('Avançar');

    // 7. Correção: consentimento, plano de correção, execução, nova execução e relatório
    expect(screen.getByText(/A aplicação não subiu/)).toBeTruthy();
    await click('Pedir correção à IA');
    await click('Enviar');
    expect(screen.getByText('Diagnóstico: Senha do banco errada.')).toBeTruthy();
    await click('Aprovar plano');
    expect(api.plan.approve).toHaveBeenCalledWith('plan-fix', ['fix-1', 'fix-2']);
    await click('Iniciar instalação');
    expect(api.exec.start).toHaveBeenCalledWith('plan-fix');
    await emitExec(
      { type: 'status', stepId: 'fix-1', status: 'ok' },
      { type: 'status', stepId: 'fix-2', status: 'already-ok' },
      { type: 'finished', planId: 'plan-fix', allDone: true },
    );
    await click('Rodar de novo');
    await emitRun({ type: 'outcome', outcome: { ok: true, url: 'http://localhost:8080/app', startedInMs: 1000, viaTerminal: true } });
    expect(screen.getByLabelText('Relatório final')).toBeTruthy();
    expect(screen.getByText('http://localhost:8080/app')).toBeTruthy();
    expect(screen.getByText(/Aplicada: Senha do banco errada/)).toBeTruthy();
    await click('Concluído');
    expect(screen.getByText('Setup concluído. Bom desenvolvimento!')).toBeTruthy();

    // Volta ao primeiro passo pela trilha de etapas.
    await act(async () => { fireEvent.click(screen.getByTitle('Selecionar projeto')); });
    expect(button('Trocar pasta')).toBeTruthy();
    expect(button('Voltar').hasAttribute('disabled')).toBe(true);
  });
});
