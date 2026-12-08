// Formulário do .env: campos das chaves do plano; segredos em campo de senha.
import { useState, type FormEvent } from 'react';
import type { EnvField } from '../../shared/execution';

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

  return (
    <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="env-title">
      <form className="dialog__box" onSubmit={submit}>
        <h3 id="env-title" className="card__title">Valores do .env do projeto</h3>
        <p className="muted">Os valores ficam só no arquivo .env do projeto (permissão 600) e nunca vão para a IA.</p>
        {fields.map((field) => (
          <label key={field.key} className="field">
            <span>{field.key}</span>
            <input
              type={field.secret ? 'password' : 'text'}
              autoComplete="off"
              value={values[field.key] ?? ''}
              onChange={(e) => setValues((current) => ({ ...current, [field.key]: e.target.value }))}
            />
          </label>
        ))}
        <div className="step-content__actions">
          <button type="submit" className="btn btn--primary">Gravar .env</button>
        </div>
      </form>
    </div>
  );
}

export default EnvForm;
