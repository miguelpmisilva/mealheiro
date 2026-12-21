import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { Banco } from '../domain/tipos';
import { db, exportarCopia, restaurarCopia } from '../db/baseDados';
import { adivinharBanco, desfazerImportacao, guardarImportacao, lerFicheiro, type ResultadoImportacao } from '../importacao/importar';
import { confirmarTransferencia, criarRegra, rejeitarTransferencia } from '../categorizacao/acoes';
import { euro, useDados } from '../componentes/dados';

const CHAVE_PISTAS = 'mealheiro.pistas';

export function ImportarERegras() {
  const d = useDados();
  const importacoes = useLiveQuery(() => db.importacoes.orderBy('dataImportacao').reverse().toArray(), []) ?? [];
  const [ficheiros, setFicheiros] = useState<File[]>([]);
  const [banco, setBanco] = useState<Banco | ''>('');
  const [resultado, setResultado] = useState<Array<{ ficheiro: string } & ResultadoImportacao>>([]);
  const [erro, setErro] = useState('');
  const [pistas, setPistas] = useState(() => JSON.parse(localStorage.getItem(CHAVE_PISTAS) ?? '{"nome":"","digitos":""}'));
  const [novaRegra, setNovaRegra] = useState({ texto: '', categoriaId: 0 });
  const [novaCategoria, setNovaCategoria] = useState('');

  async function escolher(lista: FileList | null) {
    const fs = [...(lista ?? [])];
    setFicheiros(fs);
    setErro('');
    if (fs[0]) setBanco((await adivinharBanco(fs[0]).catch(() => undefined)) ?? '');
  }

  async function importar() {
    if (!banco) return setErro('Indica de que conta é o extrato.');
    const conta = d.contas.find((c) => c.banco === banco)!;
    localStorage.setItem(CHAVE_PISTAS, JSON.stringify(pistas));
    const res = [];
    try {
      for (const f of ficheiros) {
        const { movimentos: lidos, titular } = await lerFicheiro(f, banco);
        if (!lidos.length) throw new Error(`Não encontrei movimentos em ${f.name}.`);
        // O nome do titular no extrato ajuda a reconhecer transferências entre as minhas contas
        if (titular && !pistas.nome) {
          pistas.nome = titular;
          setPistas({ ...pistas });
          localStorage.setItem(CHAVE_PISTAS, JSON.stringify(pistas));
        }
        const r = await guardarImportacao(lidos, {
          contaId: conta.id!,
          banco,
          ficheiro: f.name,
          pistas: { nome: pistas.nome, digitosCartoes: String(pistas.digitos).split(/[,\s]+/).filter(Boolean) },
        });
        res.push({ ficheiro: f.name, ...r });
      }
      setResultado(res);
      setFicheiros([]);
    } catch (e) {
      setErro((e as Error).message);
    }
  }

  const porRever = d.movimentos.filter((m) => m.porRever && m.valor < 0);
  const porCategorizar = d.movimentos.filter((m) => m.categoriaId === d.porCategorizarId).length;

  if (!d.pronto) return null;
  return (
    <>
      <div className="cartao">
        <h2>Importar extratos</h2>
        <div className="filtros">
          <input type="file" multiple accept=".csv,.txt,.xlsx,.xls,.pdf" onChange={(e) => escolher(e.target.files)} />
          <select value={banco} onChange={(e) => setBanco(e.target.value as Banco)}>
            <option value="">De que conta é?</option>
            <option value="moey">Moey</option>
            <option value="revolut">Revolut</option>
          </select>
          <button className="primario" disabled={!ficheiros.length} onClick={importar}>Importar</button>
        </div>
        <details style={{ marginTop: 12 }}>
          <summary>Pistas para reconhecer transferências entre as minhas contas</summary>
          <div className="filtros" style={{ marginTop: 8 }}>
            <input placeholder="O meu nome como aparece no extrato" value={pistas.nome} onChange={(e) => setPistas({ ...pistas, nome: e.target.value })} />
            <input placeholder="Últimos dígitos dos cartões (ex.: 1234, 5678)" value={pistas.digitos} onChange={(e) => setPistas({ ...pistas, digitos: e.target.value })} />
          </div>
        </details>
        {erro && <p className="negativo">{erro}</p>}
        {resultado.map((r) => (
          <p key={r.importacaoId}>
            <strong>{r.ficheiro}</strong>: {r.novos} movimentos novos, {r.duplicados} duplicados ignorados, {r.porCategorizar} por categorizar,{' '}
            {r.transferencias} entre as tuas contas ou a poupança{r.transferenciasPorRever ? ` (${r.transferenciasPorRever} por rever)` : ''}.
          </p>
        ))}
        {porCategorizar > 0 && <p className="aviso">Tens {porCategorizar} movimentos por categorizar. <a href="#/movimentos">Categorizar</a></p>}
      </div>

      {porRever.length > 0 && (
        <div className="cartao">
          <h2>Transferências por confirmar</h2>
          <table className="tabela-movel"><tbody>
            {porRever.map((m) => {
              const par = d.movimentos.find((x) => x.id === m.parTransferenciaId);
              return (
                <tr key={m.id}>
                  <td>{m.data} · {m.descricao}<br />{par && <span className="vazio">↳ {par.data} · {par.descricao}</span>}</td>
                  <td className="num">{euro(m.valor)}</td>
                  <td>
                    <button className="primario" onClick={() => confirmarTransferencia(m, d.transfId)}>É minha</button>{' '}
                    <button onClick={() => rejeitarTransferencia(m, d.porCategorizarId)}>Não é</button>
                  </td>
                </tr>
              );
            })}
          </tbody></table>
        </div>
      )}

      <div className="cartao">
        <h2>Importações</h2>
        {importacoes.length === 0 ? <p className="vazio">Nenhuma importação ainda.</p> : (
          <table className="tabela-movel"><tbody>
            {importacoes.map((i) => (
              <tr key={i.id}>
                <td>{new Date(i.dataImportacao).toLocaleString('pt-PT')}</td><td className="partir">{i.ficheiro}</td><td>{i.banco}</td>
                <td className="num">{i.numMovimentos} mov.</td>
                <td><button onClick={() => desfazerImportacao(i.id!)}>Desfazer</button></td>
              </tr>
            ))}
          </tbody></table>
        )}
      </div>

      <div className="grelha2">
        <div className="cartao">
          <h2>Categorias</h2>
          <table><tbody>
            {d.categorias.map((c) => (
              <tr key={c.id}>
                <td><input type="color" value={c.cor} onChange={(e) => db.categorias.update(c.id!, { cor: e.target.value })} /></td>
                <td><input value={c.icone} style={{ width: 48 }} onChange={(e) => db.categorias.update(c.id!, { icone: e.target.value })} /></td>
                <td><input value={c.nome} onChange={(e) => db.categorias.update(c.id!, { nome: e.target.value })} /></td>
              </tr>
            ))}
          </tbody></table>
          <div className="filtros" style={{ marginTop: 8 }}>
            <input placeholder="Nova categoria" value={novaCategoria} onChange={(e) => setNovaCategoria(e.target.value)} />
            <button disabled={!novaCategoria.trim()} onClick={async () => { await db.categorias.add({ nome: novaCategoria.trim(), cor: '#607d8b', icone: '🏷️' }); setNovaCategoria(''); }}>Adicionar</button>
          </div>
        </div>
        <div className="cartao">
          <h2>Regras</h2>
          <div className="filtros">
            <input placeholder="Texto na descrição" value={novaRegra.texto} onChange={(e) => setNovaRegra({ ...novaRegra, texto: e.target.value })} />
            <select value={novaRegra.categoriaId} onChange={(e) => setNovaRegra({ ...novaRegra, categoriaId: Number(e.target.value) })}>
              <option value={0}>Categoria…</option>
              {d.categorias.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
            <button disabled={!novaRegra.texto || !novaRegra.categoriaId} onClick={async () => { await criarRegra(novaRegra.texto, novaRegra.categoriaId, d.porCategorizarId); setNovaRegra({ texto: '', categoriaId: 0 }); }}>Adicionar</button>
          </div>
          <table style={{ marginTop: 8 }}><tbody>
            {[...d.regras].sort((a, b) => a.textoAProcurar.localeCompare(b.textoAProcurar)).map((r) => (
              <tr key={r.id}>
                <td>{r.textoAProcurar}</td>
                <td>{r.marcaTransferencia ? 'pista de transferência' : d.categoria(r.categoriaId)?.nome}</td>
                <td><button onClick={() => db.regras.delete(r.id!)}>Apagar</button></td>
              </tr>
            ))}
          </tbody></table>
        </div>
      </div>

      <div className="cartao">
        <h2>Cópia de segurança</h2>
        <p className="vazio">Os dados ficam só neste aparelho (neste browser). Não passam sozinhos entre o telemóvel e o computador. Exporta de vez em quando para um ficheiro.</p>
        <div className="filtros">
          <button onClick={async () => {
            const url = URL.createObjectURL(await exportarCopia());
            const a = document.createElement('a');
            a.href = url; a.download = `mealheiro-${new Date().toISOString().slice(0, 10)}.json`; a.click();
            URL.revokeObjectURL(url);
          }}>Exportar cópia</button>
          <label>Restaurar: <input type="file" accept=".json" onChange={async (e) => { const f = e.target.files?.[0]; if (f) await restaurarCopia(await f.text()); }} /></label>
        </div>
      </div>
    </>
  );
}
