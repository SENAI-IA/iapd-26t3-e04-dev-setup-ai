// Raiz da interface: só compõe hooks e componentes.
import { STEPS } from './steps';
import { blockerByStep, canAdvanceByStep } from './stepRules';
import { renderStepContent } from './stepContent';
import { useSetupFlow } from './hooks/useSetupFlow';
import { useWizard } from './hooks/useWizard';
import Header from './components/Header';
import Stepper from './components/Stepper';
import StepPanel from './components/StepPanel';
import Footer from './components/Footer';

function App() {
  const flow = useSetupFlow();
  const wizard = useWizard((stepId) => canAdvanceByStep(stepId, flow.context));
  const content = renderStepContent(flow)[wizard.step.id];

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
          position={{ current: wizard.current, total: STEPS.length, isFirst: wizard.isFirst, isLast: wizard.isLast }}
          canAdvance={wizard.canAdvance}
          blocker={blockerByStep[wizard.step.id](flow.context)}
          completed={wizard.completed}
          onPrev={wizard.goPrev}
          onNext={wizard.goNext}
        >
          {content()}
        </StepPanel>
      </main>
      <Footer versions={window.devSetup?.versions} />
    </div>
  );
}

export default App;
