// Diálogo de consentimento antes do primeiro envio à IA: o que vai, para quem, e o conteúdo exato.
import { useState } from 'react';
import type { AiPayloadPreview } from '../../shared/plan';

interface ConsentDialogProps {
  preview: AiPayloadPreview;
  onConfirm: () => void;
  onCancel: () => void;
}

function ConsentDialog({ preview, onConfirm, onCancel }: ConsentDialogProps) {
  const [showPayload, setShowPayload] = useState(false);
  return (
    <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="consent-title">
      <div className="dialog__box">
        <h3 id="consent-title" className="card__title">Dados enviados para {preview.providerLabel}</h3>
        <ul className="dialog__list">
          {preview.items.map((item) => <li key={item}>{item}</li>)}
        </ul>
        {preview.maskedCount > 0 && <p className="muted">{preview.maskedCount} trecho(s) com cara de segredo foram mascarados.</p>}
        {preview.usesDataForTraining && (
          <p className="alert alert--warn">No tier gratuito, o provedor pode usar o conteúdo enviado para melhorar os modelos dele.</p>
        )}
        <button type="button" className="btn btn--ghost btn--small" onClick={() => setShowPayload((v) => !v)}>
          {showPayload ? 'Ocultar dados enviados' : 'Ver dados enviados'}
        </button>
        {showPayload && <pre className="dialog__payload">{preview.payload}</pre>}
        <div className="step-content__actions">
          <button type="button" className="btn btn--ghost" onClick={onCancel}>Cancelar</button>
          <button type="button" className="btn btn--primary" onClick={onConfirm}>Enviar</button>
        </div>
      </div>
    </div>
  );
}

export default ConsentDialog;
