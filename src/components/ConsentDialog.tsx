// Diálogo de consentimento antes do primeiro envio à IA: o que vai, para quem, e o conteúdo exato.
import { useState } from 'react';
import type { AiPayloadPreview } from '../../shared/plan';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Alert } from './feedback';

interface ConsentDialogProps {
  preview: AiPayloadPreview;
  onConfirm: () => void;
  onCancel: () => void;
}

function ConsentDialog({ preview, onConfirm, onCancel }: ConsentDialogProps) {
  const [showPayload, setShowPayload] = useState(false);
  return (
    <Dialog open onOpenChange={(open) => !open && onCancel()}>
      <DialogContent className="max-h-[85vh] overflow-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Dados enviados para {preview.providerLabel}</DialogTitle>
          <DialogDescription>Confira o que sai desta máquina antes de confirmar.</DialogDescription>
        </DialogHeader>
        <ul className="m-0 list-disc space-y-1 pl-5 text-sm">
          {preview.items.map((item) => <li key={item}>{item}</li>)}
        </ul>
        {preview.maskedCount > 0 && (
          <p className="text-sm text-muted-foreground">{preview.maskedCount} trecho(s) com cara de segredo foram mascarados.</p>
        )}
        {preview.usesDataForTraining && (
          <Alert tone="warn">No tier gratuito, o provedor pode usar o conteúdo enviado para melhorar os modelos dele.</Alert>
        )}
        <Button variant="outline" size="sm" type="button" className="self-start" onClick={() => setShowPayload((v) => !v)}>
          {showPayload ? 'Ocultar dados enviados' : 'Ver dados enviados'}
        </Button>
        {showPayload && (
          <pre className="m-0 max-h-64 overflow-auto rounded-md bg-muted p-3 font-mono text-xs whitespace-pre-wrap">{preview.payload}</pre>
        )}
        <DialogFooter>
          <Button variant="outline" type="button" onClick={onCancel}>Cancelar</Button>
          <Button type="button" onClick={onConfirm}>Enviar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default ConsentDialog;
