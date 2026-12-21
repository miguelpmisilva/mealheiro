import { useState } from 'react';
import type { Categoria, Movimento } from '../domain/tipos';
import { construirDivisao, falta, type ParteEditada } from '../categorizacao/divisao';
import { desfazerDivisao, guardarDivisao } from '../categorizacao/acoes';
import { euro } from './dados';

/** Divide um movimento por várias categorias. As partes têm de somar o valor total. */
export function EditorDivisao({ movimento, categorias, onFechar }: { movimento: Movimento; categorias: Categoria[]; onFechar: () => void }) {
  const total = Math.abs(movimento.valor);
  const [partes, setPartes] = useState<ParteEditada[]>(() =>
    movimento.divisoes?.length
      ? movimento.divisoes.map((d) => ({ categoriaId: d.categoriaId, valor: Math.abs(d.valor) }))
      : [{ categoriaId: movimento.categoriaId, valor: total }, { categoriaId: 0, valor: 0 }],
  );
  const [erro, setErro] = useState('');
  const escolhiveis = categorias.filter((c) => c.sistema !== 'transferencias-proprias' && c.sistema !== 'por-categorizar');
  const resto = falta(movimento.valor, partes);

  const mudar = (i: number, p: Partial<ParteEditada>) => setPartes(partes.map((x, j) => (j === i ? { ...x, ...p } : x)));

  async function guardar() {
    const r = construirDivisao(movimento.valor, partes);
    if ('erro' in r) return setErro(r.erro);
    await guardarDivisao(movimento, r.divisoes);
    onFechar();
  }

  return (
    <div className="aviso">
      <strong>Dividir {movimento.comerciante} ({euro(total)})</strong>
      {partes.map((p, i) => (
        <div className="filtros" key={i} style={{ marginTop: 6 }}>
          <select value={p.categoriaId} onChange={(e) => mudar(i, { categoriaId: Number(e.target.value) })}>
            <option value={0}>Categoria…</option>
            {escolhiveis.map((c) => <option key={c.id} value={c.id}>{c.icone} {c.nome}</option>)}
          </select>
          <input type="number" min="0" step="0.01" style={{ width: 110 }} value={p.valor || ''}
            onChange={(e) => mudar(i, { valor: Number(e.target.value) })} /> €
          {partes.length > 2 && <button onClick={() => setPartes(partes.filter((_, j) => j !== i))}>Tirar</button>}
          {resto > 0 && <button onClick={() => mudar(i, { valor: Math.round((p.valor + resto) * 100) / 100 })}>+ o que falta</button>}
        </div>
      ))}
      <div className="filtros" style={{ marginTop: 8 }}>
        <button onClick={() => setPartes([...partes, { categoriaId: 0, valor: 0 }])}>Mais uma parte</button>
        <span className={resto === 0 ? 'positivo' : 'negativo'}>
          {resto === 0 ? 'Bate certo ✓' : resto > 0 ? `Falta distribuir ${euro(resto)}` : `Passa ${euro(-resto)} do total`}
        </span>
        <button className="primario" onClick={guardar}>Guardar</button>
        {movimento.divisoes && <button onClick={async () => { await desfazerDivisao(movimento); onFechar(); }}>Deixar de dividir</button>}
        <button onClick={onFechar}>Cancelar</button>
      </div>
      {erro && <p className="negativo">{erro}</p>}
    </div>
  );
}
