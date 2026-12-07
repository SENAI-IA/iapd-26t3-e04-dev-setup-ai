// Raiz da interface: só compõe hooks e componentes.
import { STEPS } from './steps';
import { canAdvanceByStep } from './stepRules';
import { useProjectSelection } from './hooks/useProjectSelection';
import { useWizard } from './hooks/useWizard';
import Header from './components/Header';
import Stepper from './components/Stepper';
import StepPanel from './components/StepPanel';
import ProjectPicker from './components/ProjectPicker';
import Footer from './components/Footer';

function App() {
  const projectSelection = useProjectSelection();
  const wizard = useWizard((stepId) =>
    canAdvanceByStep[stepId]({ project: projectSelection.project }),
  );

  return (
    <div className="app">
      <div className="app__backdrop" aria-hidden="true" />
      <Header />
      <main className="app__main">
        <Stepper
          steps={STEPS}
          current={wizard.current}
          unlocked={wizard.unlocked}
          progress={wizard.progress}
          onGoToStep={wizard.goToStep}
        />
        <StepPanel
          step={wizard.step}
          current={wizard.current}
          total={STEPS.length}
          canAdvance={wizard.canAdvance}
          isFirst={wizard.isFirst}
          isLast={wizard.isLast}
          onPrev={wizard.goPrev}
          onNext={wizard.goNext}
        >
          {wizard.step.id === 'projeto' && (
            <ProjectPicker
              project={projectSelection.project}
              selecting={projectSelection.selecting}
              error={projectSelection.error}
              onSelect={projectSelection.select}
            />
          )}
        </StepPanel>
      </main>
      <Footer versions={window.devSetup?.versions} />
    </div>
  );
}

export default App;
