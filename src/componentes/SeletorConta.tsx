import type { Conta } from '../domain/tipos';

export function SeletorConta({ contas, valor, onChange }: { contas: Conta[]; valor?: number; onChange: (id?: number) => void }) {
  return (
    <select value={valor ?? ''} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : undefined)}>
      <option value="">As duas contas</option>
      {contas.map((c) => (
        <option key={c.id} value={c.id}>{c.nome}</option>
      ))}
    </select>
  );
}
