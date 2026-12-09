// Formulário do .env: campos das chaves do plano; segredos em campo de senha.
import { useState, type FormEvent } from 'react';
import type { EnvField } from '../../shared/execution';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface EnvFormProps {
  fields: EnvField[];
  onSubmit: (values: Record<string, string>) => void;
}

function EnvForm({ fields, onSubmit }: EnvFormProps) {
  const [values, setValues] = useState<Record<string, string>>(
    () => Object.fromEntries(fields.map((f) => [f.key, f.defaultValue ?? ''])),
  );

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit(values);
  };

  // Sem botão de cancelar: a instalação espera estes valores, então o diálogo só fecha ao gravar.
  const keepOpen = (event: Event) => event.preventDefault();

  return (
    <Dialog open>
      <DialogContent
        showCloseButton={false}
        onEscapeKeyDown={keepOpen}
        onInteractOutside={keepOpen}
        className="max-h-[85vh] overflow-auto sm:max-w-xl"
      >
        <form className="grid gap-4" onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>Valores do .env do projeto</DialogTitle>
            <DialogDescription>
              Os valores ficam só no arquivo .env do projeto (permissão 600) e nunca vão para a IA.
            </DialogDescription>
          </DialogHeader>
          {fields.map((field) => (
            <div key={field.key} className="grid gap-2">
              <Label htmlFor={`env-${field.key}`}>{field.key}</Label>
              <Input
                id={`env-${field.key}`}
                type={field.secret ? 'password' : 'text'}
                autoComplete="off"
                value={values[field.key] ?? ''}
                onChange={(e) => setValues((current) => ({ ...current, [field.key]: e.target.value }))}
              />
            </div>
          ))}
          <DialogFooter>
            <Button type="submit">Gravar .env</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default EnvForm;
