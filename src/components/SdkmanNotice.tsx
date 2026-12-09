// Bloco "SDKMAN necessário": comandos para o dev rodar no próprio terminal, com botão Copiar.
import { useState } from 'react';
import { SDKMAN_INSTALL_STEPS, SDKMAN_REASON } from '../prerequisites';
import { Button } from '@/components/ui/button';

function SdkmanNotice() {
  const [copied, setCopied] = useState<number | null>(null);

  const copy = async (index: number, command: string) => {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(index);
    } catch {
      setCopied(null);
    }
  };

  return (
    <section className="notice" aria-labelledby="sdkman-title">
      <h3 id="sdkman-title" className="notice__title">SDKMAN necessário</h3>
      <p className="notice__text">{SDKMAN_REASON}</p>
      <ol className="commands">
        {SDKMAN_INSTALL_STEPS.map((step, index) => (
          <li key={step.command} className="commands__item">
            <span>{step.text}</span>
            <code className="commands__code">{step.command}</code>
            <Button variant="outline" size="sm" type="button" onClick={() => copy(index, step.command)}>
              {copied === index ? 'Copiado' : 'Copiar'}
            </Button>
          </li>
        ))}
      </ol>
    </section>
  );
}

export default SdkmanNotice;
