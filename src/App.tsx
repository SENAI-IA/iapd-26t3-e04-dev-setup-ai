import { useState } from 'react';
import { STEPS } from './steps';
import type { SelectedProject } from './types';
import Header from './components/Header';
import Stepper from './components/Stepper';
import StepPanel from './components/StepPanel';
import ProjectPicker from './components/ProjectPicker';
import Footer from './components/Footer';

// Tipagem do que o preload expõe em window.devSetup.
// Conforme o projeto crescer, esta interface acompanha as pontes adicionadas.
declare global {
  interface Window {
    devSetup: {
      versions: {
        node: string;
        chrome: string;
        electron: string;
      };
      selectProject: () => Promise<SelectedProject | null>;
    };
  }
}

function App() {
  const versions = window.devSetup?.versions;
  const [current, setCurrent] = useState(0);
  // Índice do passo mais avançado já liberado. Um passo só é acessível se
  // todos os anteriores foram concluídos (via botão "Avançar").
  const [unlocked, setUnlocked] = useState(0);
  // Projeto Java selecionado pelo usuário (via diálogo nativo do Electron).
  const [project, setProject] = useState<SelectedProject | null>(null);
  const [selecting, setSelecting] = useState(false);

  const step = STEPS[current];
  const isFirst = current === 0;
  const isLast = current === STEPS.length - 1;
  const progress = Math.round(((current + 1) / STEPS.length) * 100);

  // Regras para liberar o botão "Avançar" por passo.
  // O passo "projeto" exige um projeto selecionado antes de prosseguir.
  const canAdvance = step.id === 'projeto' ? project !== null : true;

  const selectProject = async () => {
    setSelecting(true);
    try {
      const selected = await window.devSetup?.selectProject();
      if (selected) {
        setProject(selected);
      }
    } finally {
      setSelecting(false);
    }
  };

  const goPrev = () => setCurrent((i) => Math.max(0, i - 1));

  const goNext = () => {
    if (isLast || !canAdvance) {
      return;
    }
    // Conclui o passo atual (libera o próximo) e avança.
    setUnlocked((u) => Math.max(u, current + 1));
    setCurrent((i) => Math.min(STEPS.length - 1, i + 1));
  };

  const goToStep = (index: number) => {
    // Só permite acessar passos já liberados (concluídos ou o atual).
    if (index <= unlocked) {
      setCurrent(index);
    }
  };

  return (
    <div className="app">
      <div className="app__backdrop" aria-hidden="true" />

      <Header />

      <main className="app__main">
        <Stepper
          steps={STEPS}
          current={current}
          unlocked={unlocked}
          progress={progress}
          onGoToStep={goToStep}
        />

        <StepPanel
          step={step}
          current={current}
          total={STEPS.length}
          canAdvance={canAdvance}
          isFirst={isFirst}
          isLast={isLast}
          onPrev={goPrev}
          onNext={goNext}
        >
          {step.id === 'projeto' && (
            <ProjectPicker
              project={project}
              selecting={selecting}
              onSelect={selectProject}
            />
          )}
        </StepPanel>
      </main>

      <Footer versions={versions} />
    </div>
  );
}

export default App;
