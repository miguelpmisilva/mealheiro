import { useMemo, useState } from 'react';
import { apagarMovimentos } from '../categorizacao/acoes';
import { normalizarTexto } from '../importacao/normalizar';
import { euro, nomeMes, useDados } from '../componentes/dados';
import { usePeriodo } from '../componentes/periodo';
import { SeletorMeses } from '../componentes/SeletorMeses';
import { SeletorConta } from '../componentes/SeletorConta';
import { ListaMovimentos } from '../componentes/ListaMovimentos';
import { DetalheMovimento } from '../componentes/DetalheMovimento';

const TIPOS = [
  { id: 'tudo', nome: 'Tudo' },
  { id: 'gasto', nome: 'Gastos' },
  { id: 'rendimento', nome: 'Entradas' },
  { id: 'transferencia', nome: 'Entre contas' },
  { id: 'por-categorizar', nome: 'Por categorizar' },
] as const;
type Tipo = (typeof TIPOS)[number]['id'];

export function Movimentos() {
  const d = useDados();
  const p = usePeriodo();
  const [pesquisa, setPesquisa] = useState('');
  const [tipo, setTipo] = useState<Tipo>('tudo');
  const [categoriaId, setCategoriaId] = useState<number>();
  const [minimo, setMinimo] = useState('');
  const [aberto, setAberto] = useState<number>();

  const lista = useMemo(() => {
    const q = normalizarTexto(pesquisa);
    return d.movimentos.filter(
      (m) =>
        (!q || normalizarTexto(`${m.descricao} ${m.comerciante}`).includes(q)) &&
        (!p.mes || m.data.startsWith(p.mes)) &&
        (p.contaId === undefined || m.contaId === p.contaId) &&
        (tipo === 'tudo' || (tipo === 'por-categorizar' ? m.categoriaId === d.porCategorizarId : m.tipo === tipo)) &&
        (categoriaId === undefined || m.categoriaId === categoriaId) &&
        (!minimo || Math.abs(m.valor) >= Number(minimo)),
    );
  }, [d.movimentos, d.porCategorizarId, pesquisa, p.mes, p.contaId, tipo, categoriaId, minimo]);

  if (!d.pronto) return null;
  const saidas = lista.filter((m) => m.tipo === 'gasto').reduce((s, m) => s - m.valor, 0);
  const entradas = lista.filter((m) => m.tipo === 'rendimento').reduce((s, m) => s + m.valor, 0);
  const nomeConta = p.contaId !== undefined ? d.contas.find((c) => c.id === p.contaId)?.nome : undefined;

  return (
    <>
      <div className="barra-periodo">
        <SeletorMeses meses={p.meses} valor={p.escolha} onChange={p.setEscolha} />
        <SeletorConta contas={d.contas} valor={p.contaId} onChange={p.setContaId} />
      </div>

      <input className="pesquisa" type="search" placeholder="🔍  Procurar (ex.: Glovo, Pingo Doce…)" value={pesquisa} onChange={(e) => setPesquisa(e.target.value)} />

      <div className="fichas-filtro">
        {TIPOS.map((t) => (
          <button key={t.id} className={tipo === t.id ? 'ativo' : ''} onClick={() => setTipo(t.id)}>{t.nome}</button>
        ))}
      </div>

      <details className="mais-filtros" open={categoriaId !== undefined || !!minimo}>
        <summary>Mais filtros</summary>
        <div className="filtros">
          <select value={categoriaId ?? ''} onChange={(e) => setCategoriaId(e.target.value ? Number(e.target.value) : undefined)}>
            <option value="">Todas as categorias</option>
            {d.categorias.map((c) => <option key={c.id} value={c.id}>{c.icone} {c.nome}</option>)}
          </select>
          <input type="number" inputMode="decimal" min="0" placeholder="Valor mínimo €" value={minimo} onChange={(e) => setMinimo(e.target.value)} />
        </div>
      </details>

      <section className="resumo-lista">
        <div><span className="rotulo">Movimentos</span><strong>{lista.length}</strong></div>
        <div><span className="rotulo">Saídas</span><strong className="negativo">{euro(saidas)}</strong></div>
        <div><span className="rotulo">Entradas</span><strong className="positivo">{euro(entradas)}</strong></div>
      </section>

      <ListaMovimentos movimentos={lista} onAbrir={(m) => setAberto(m.id)} />

      {lista.length > 0 && (!p.todos || pesquisa || tipo !== 'tudo' || categoriaId !== undefined || minimo || nomeConta) && (
        <button className="perigo apagar-lista" onClick={async () => {
          const qual = [!p.todos && nomeMes(p.mes), nomeConta].filter(Boolean).join(', ');
          if (!confirm(`Apagar ${lista.length === 1 ? 'este movimento' : `estes ${lista.length} movimentos`}${qual ? ` (${qual})` : ''}? Não dá para desfazer, mas podes voltar a importá-los do extrato.`)) return;
          await apagarMovimentos(lista.map((m) => m.id!), d.porCategorizarId);
        }}>Apagar {lista.length === 1 ? 'este movimento' : `estes ${lista.length} movimentos`}</button>
      )}

      {aberto !== undefined && <DetalheMovimento id={aberto} onFechar={() => setAberto(undefined)} />}
    </>
  );
}
