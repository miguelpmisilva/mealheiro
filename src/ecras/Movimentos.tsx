import { Fragment, useMemo, useState } from 'react';
import type { Movimento } from '../domain/tipos';
import { apagarMovimentos, criarRegra, mudarCategoria, sugerirTextoRegra } from '../categorizacao/acoes';
import { mesDe, mesesComMovimentos } from '../resumos/calculos';
import { normalizarTexto } from '../importacao/normalizar';
import { dataCurta, dataNormal, euro, nomeMes, useDados, useTelemovel } from '../componentes/dados';
import { SeletorConta } from '../componentes/SeletorConta';
import { EditorDivisao } from '../componentes/EditorDivisao';

export function Movimentos() {
  const d = useDados();
  const telemovel = useTelemovel();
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

  const etiquetas = (m: Movimento) => (
    <>
      {m.tipo === 'transferencia' && <span className="etiqueta">{m.porRever ? 'transferência? (rever)' : 'transferência'}</span>}
      {m.divisoes && m.tipo !== 'transferencia' && (
        <span className="etiqueta" title={m.divisoes.map((x) => `${d.categoria(x.categoriaId)?.nome}: ${euro(Math.abs(x.valor))}`).join(' · ')}>
          dividido: {m.divisoes.map((x) => d.categoria(x.categoriaId)?.nome).join(' + ')}
        </span>
      )}
    </>
  );
  const seletorCategoria = (m: Movimento) => (
    <select value={m.categoriaId} onChange={(e) => aoMudar(m, Number(e.target.value))} aria-label="Categoria">
      {d.categorias.map((c) => <option key={c.id} value={c.id}>{c.icone} {c.nome}</option>)}
    </select>
  );
  const editor = (m: Movimento) => <EditorDivisao movimento={m} categorias={d.categorias} onFechar={() => setADividir(undefined)} />;
  const botaoDividir = (m: Movimento) =>
    m.tipo !== 'transferencia' && (
      <button className="discreto" onClick={() => setADividir(aDividir === m.id ? undefined : m.id)}>Dividir</button>
    );

  async function aoMudar(m: Movimento, nova: number) {
    await mudarCategoria(m, nova, d.transfId);
    setProposta({ texto: sugerirTextoRegra(m.comerciante), categoriaId: nova });
  }

  if (!d.pronto) return null;
  const outros = (
    <>
          <select value={categoriaId ?? ''} onChange={(e) => setCategoriaId(e.target.value ? Number(e.target.value) : undefined)}>
            <option value="">Todas as categorias</option>
            {d.categorias.map((c) => <option key={c.id} value={c.id}>{c.icone} {c.nome}</option>)}
          </select>
          <SeletorConta contas={d.contas} valor={contaId} onChange={setContaId} />
          <input type="number" min="0" placeholder="Valor mínimo €" value={minimo} onChange={(e) => setMinimo(e.target.value)} style={{ width: 140 }} />
    </>
  );

  return (
    <>
      <div className="filtros">
        <input placeholder="Pesquisar…" value={pesquisa} onChange={(e) => setPesquisa(e.target.value)} />
        <select className="seletor-mes" value={mes} onChange={(e) => setMes(e.target.value)}>
          <option value="">Todos os meses</option>
          {[...meses].reverse().map((m) => <option key={m} value={m}>{nomeMes(m)}</option>)}
        </select>
        {telemovel ? (
          <details className="mais-filtros" open={categoriaId !== undefined || contaId !== undefined || !!minimo}>
            <summary>Mais filtros</summary>
            <div className="filtros">{outros}</div>
          </details>
        ) : outros}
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
        <div className="cartao-topo">
          <h2>{lista.length} movimentos</h2>
          {(mes || pesquisa || categoriaId !== undefined || contaId !== undefined || minimo) && lista.length > 0 && (
            <button className="perigo" onClick={async () => {
              const qual = [mes && nomeMes(mes), contaId !== undefined && conta(contaId)].filter(Boolean).join(', ');
              if (!confirm(`Apagar ${lista.length === 1 ? 'este movimento' : `estes ${lista.length} movimentos`}${qual ? ` (${qual})` : ''}? Não dá para desfazer, mas podes voltar a importá-los do extrato.`)) return;
              await apagarMovimentos(lista.map((m) => m.id!), d.porCategorizarId);
            }}>Apagar {lista.length === 1 ? 'este' : `estes ${lista.length}`}</button>
          )}
        </div>
        {telemovel ? (
          <ul className="lista-mov">
            {lista.slice(0, 500).map((m) => (
              <li key={m.id}>
                <div className="linha-1">
                  <span className="comerciante" title={m.descricao}>{m.comerciante}</span>
                  <span className={`num ${m.valor < 0 ? 'negativo' : 'positivo'}`}>{euro(m.valor)}</span>
                </div>
                <div className="linha-2 vazio">
                  {dataCurta(m.data)} · {conta(m.contaId)} {etiquetas(m)}
                </div>
                <div className="linha-3">
                  {seletorCategoria(m)}
                  {botaoDividir(m)}
                </div>
                {aDividir === m.id && editor(m)}
              </li>
            ))}
          </ul>
        ) : (
          <table>
            <thead><tr><th>Data</th><th>Descrição</th><th>Conta</th><th>Categoria</th><th className="num">Valor</th><th></th></tr></thead>
            <tbody>
              {lista.slice(0, 500).map((m) => (
                <Fragment key={m.id}>
                <tr>
                  <td className="sem-quebra vazio">{dataNormal(m.data)}</td>
                  <td title={m.descricao}>{m.comerciante} {etiquetas(m)}</td>
                  <td>{conta(m.contaId)}</td>
                  <td>{seletorCategoria(m)}</td>
                  <td className={`num ${m.valor < 0 ? 'negativo' : 'positivo'}`}>{euro(m.valor)}</td>
                  <td>{botaoDividir(m)}</td>
                </tr>
                {aDividir === m.id && (
                  <tr><td colSpan={6}>{editor(m)}</td></tr>
                )}
                </Fragment>
              ))}
            </tbody>
          </table>
        )}
        {lista.length > 500 && <p className="vazio">A mostrar os primeiros 500. Usa os filtros para ver os restantes.</p>}
      </div>
    </>
  );
}
