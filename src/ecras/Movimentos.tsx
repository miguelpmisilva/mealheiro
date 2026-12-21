import { Fragment, useMemo, useState } from 'react';
import type { Movimento } from '../domain/tipos';
import { criarRegra, mudarCategoria, sugerirTextoRegra } from '../categorizacao/acoes';
import { mesDe, mesesComMovimentos } from '../resumos/calculos';
import { normalizarTexto } from '../importacao/normalizar';
import { euro, nomeMes, useDados } from '../componentes/dados';
import { SeletorConta } from '../componentes/SeletorConta';
import { EditorDivisao } from '../componentes/EditorDivisao';

export function Movimentos() {
  const d = useDados();
  const [pesquisa, setPesquisa] = useState('');
  const [mes, setMes] = useState('');
  const [categoriaId, setCategoriaId] = useState<number>();
  const [contaId, setContaId] = useState<number>();
  const [minimo, setMinimo] = useState('');
  const [aDividir, setADividir] = useState<number>();
  const [proposta, setProposta] = useState<{ texto: string; categoriaId: number }>();

  const meses = useMemo(() => mesesComMovimentos(d.movimentos), [d.movimentos]);
  const lista = useMemo(() => {
    const q = normalizarTexto(pesquisa);
    return d.movimentos.filter(
      (m) =>
        (!q || normalizarTexto(`${m.descricao} ${m.comerciante}`).includes(q)) &&
        (!mes || mesDe(m.data) === mes) &&
        (categoriaId === undefined || m.categoriaId === categoriaId) &&
        (contaId === undefined || m.contaId === contaId) &&
        (!minimo || Math.abs(m.valor) >= Number(minimo)),
    );
  }, [d.movimentos, pesquisa, mes, categoriaId, contaId, minimo]);

  const conta = (id: number) => d.contas.find((c) => c.id === id)?.nome;

  async function aoMudar(m: Movimento, nova: number) {
    await mudarCategoria(m, nova, d.transfId);
    setProposta({ texto: sugerirTextoRegra(m.comerciante), categoriaId: nova });
  }

  if (!d.pronto) return null;
  return (
    <>
      <div className="filtros">
        <input placeholder="Pesquisar…" value={pesquisa} onChange={(e) => setPesquisa(e.target.value)} />
        <select value={mes} onChange={(e) => setMes(e.target.value)}>
          <option value="">Todos os meses</option>
          {[...meses].reverse().map((m) => <option key={m} value={m}>{nomeMes(m)}</option>)}
        </select>
        <select value={categoriaId ?? ''} onChange={(e) => setCategoriaId(e.target.value ? Number(e.target.value) : undefined)}>
          <option value="">Todas as categorias</option>
          {d.categorias.map((c) => <option key={c.id} value={c.id}>{c.icone} {c.nome}</option>)}
        </select>
        <SeletorConta contas={d.contas} valor={contaId} onChange={setContaId} />
        <input type="number" min="0" placeholder="Valor mínimo €" value={minimo} onChange={(e) => setMinimo(e.target.value)} style={{ width: 140 }} />
      </div>

      {proposta && (
        <div className="aviso filtros">
          Criar regra para a próxima vez?
          <input value={proposta.texto} onChange={(e) => setProposta({ ...proposta, texto: e.target.value })} />
          → {d.categoria(proposta.categoriaId)?.nome}
          <button className="primario" onClick={async () => { await criarRegra(proposta.texto, proposta.categoriaId, d.porCategorizarId); setProposta(undefined); }}>Criar regra</button>
          <button onClick={() => setProposta(undefined)}>Agora não</button>
        </div>
      )}

      <div className="cartao">
        <h2>{lista.length} movimentos</h2>
        <table>
          <thead><tr><th>Data</th><th>Descrição</th><th>Conta</th><th>Categoria</th><th className="num">Valor</th><th></th></tr></thead>
          <tbody>
            {lista.slice(0, 500).map((m) => (
              <Fragment key={m.id}>
              <tr>
                <td>{m.data}</td>
                <td title={m.descricao}>
                  {m.comerciante}{' '}
                  {m.tipo === 'transferencia' && <span className="etiqueta">{m.porRever ? 'transferência? (rever)' : 'transferência'}</span>}
                  {m.divisoes && m.tipo !== 'transferencia' && (
                    <span className="etiqueta" title={m.divisoes.map((x) => `${d.categoria(x.categoriaId)?.nome}: ${euro(Math.abs(x.valor))}`).join(' · ')}>
                      dividido: {m.divisoes.map((x) => d.categoria(x.categoriaId)?.nome).join(' + ')}
                    </span>
                  )}
                </td>
                <td>{conta(m.contaId)}</td>
                <td>
                  <select value={m.categoriaId} onChange={(e) => aoMudar(m, Number(e.target.value))}>
                    {d.categorias.map((c) => <option key={c.id} value={c.id}>{c.icone} {c.nome}</option>)}
                  </select>
                </td>
                <td className={`num ${m.valor < 0 ? 'negativo' : 'positivo'}`}>{euro(m.valor)}</td>
                <td>{m.tipo !== 'transferencia' && <button onClick={() => setADividir(aDividir === m.id ? undefined : m.id)}>Dividir</button>}</td>
              </tr>
              {aDividir === m.id && (
                <tr><td colSpan={6}><EditorDivisao movimento={m} categorias={d.categorias} onFechar={() => setADividir(undefined)} /></td></tr>
              )}
              </Fragment>
            ))}
          </tbody>
        </table>
        {lista.length > 500 && <p className="vazio">A mostrar os primeiros 500. Usa os filtros para ver os restantes.</p>}
      </div>
    </>
  );
}
