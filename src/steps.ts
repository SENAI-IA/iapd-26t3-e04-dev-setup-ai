import { FolderOpen, Puzzle, ScanSearch, Sparkles, Wrench, Play, ShieldCheck, type LucideIcon } from 'lucide-react';

// Fonte única dos passos do fluxo DevSetup AI.
// A ordem aqui define a ordem exibida no wizard da interface.

export type StepId =
  | 'projeto'
  | 'ide'
  | 'varredura'
  | 'plano'
  | 'instalacao'
  | 'execucao'
  | 'validacao';

export interface Step {
  id: StepId;
  title: string;
  description: string;
  icon: LucideIcon;
}

export const STEPS: Step[] = [
  {
    id: 'projeto',
    title: 'Selecionar projeto',
    description: 'Escolha a pasta raiz do projeto Java/Maven que deseja preparar.',
    icon: FolderOpen,
  },
  {
    id: 'ide',
    title: 'Verificar IntelliJ',
    description: 'Confere o IntelliJ Ultimate, abre o projeto e verifica o MCP Server.',
    icon: Puzzle,
  },
  {
    id: 'varredura',
    title: 'Varrer máquina',
    description: 'Detecta JDKs, Maven, WildFly, PostgreSQL, Docker e SDKMAN já instalados.',
    icon: ScanSearch,
  },
  {
    id: 'plano',
    title: 'Planejar com IA',
    description: 'A IA cruza a varredura com os requisitos do projeto e monta o plano para você aprovar.',
    icon: Sparkles,
  },
  {
    id: 'instalacao',
    title: 'Instalar e configurar',
    description: 'Executa o plano aprovado, um passo por vez, verificando cada resultado.',
    icon: Wrench,
  },
  {
    id: 'execucao',
    title: 'Rodar no IntelliJ',
    description: 'Roda a aplicação pela IDE e confere se ela subiu.',
    icon: Play,
  },
  {
    id: 'validacao',
    title: 'Validar e corrigir',
    description: 'Se não subiu, a IA lê o log e propõe 1 correção. No fim, mostra o relatório.',
    icon: ShieldCheck,
  },
];
