import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { Banco } from '../domain/tipos';
import { db } from '../db/baseDados';
import { adivinharBanco, desfazerImportacao, guardarImportacao, lerFicheiro, type ResultadoImportacao } from '../importacao/importar';
import { confirmarTransferencia, rejeitarTransferencia } from '../categorizacao/acoes';
import { dataNormal, euro, useDados } from '../componentes/dados';
import { verificarExtratos } from '../resumos/calculos';

const CHAVE_PISTAS = 'mealheiro.pistas';

export function Importar() {
  const d = useDados();
  const verificacao = useMemo(() => verificarExtratos(d.movimentos), [d.movimentos]);
  const estadoDe = (importacaoId: number) => verificacao.extratos.find((e) => e.importacaoId === importacaoId);
  const importacoes = useLiveQuery(() => db.importacoes.orderBy('dataImportacao').reverse().toArray(), []) ?? [];
  const [ficheiros, setFicheiros] = useState<File[]>([]);
  const [banco, setBanco] = useState<Banco | ''>('');
  const [resultado, setResultado] = useState<Array<{ ficheiro: string } & ResultadoImportacao>>([]);
  const [erro, setErro] = useState('');
  const [pistas, setPistas] = useState(() => JSON.parse(localStorage.getItem(CHAVE_PISTAS) ?? '{"nome":"","digitos":""}'));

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
        <h2>Escolher ficheiros</h2>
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
        {verificacao.lacunas.map((l) => (
          <p key={`${l.contaId}-${l.antesDe}`} className="aviso">
            ⚠ {d.contas.find((c) => c.id === l.contaId)?.nome}: entre {dataNormal(l.depoisDe)} e {dataNormal(l.antesDe)} o saldo salta {euro(l.diferenca)}.
            Provavelmente falta importar o extrato desse período.
          </p>
        ))}
        {importacoes.length === 0 ? <p className="vazio">Nenhuma importação ainda.</p> : (
          <table className="tabela-movel"><tbody>
            {importacoes.map((i) => (
              <tr key={i.id}>
                <td>{new Date(i.dataImportacao).toLocaleString('pt-PT')}</td><td className="partir">{i.ficheiro}</td><td>{i.banco}</td>
                <td className="num">{i.numMovimentos} mov.</td>
                <td>
                  {(() => {
                    const e = estadoDe(i.id!);
                    if (!e) return <span className="vazio">sem saldos para conferir</span>;
                    return e.linhasQueNaoBatem
                      ? <span className="negativo">⚠ {e.linhasQueNaoBatem} linhas não batem com o saldo</span>
                      : <span className="positivo">✓ saldos batem</span>;
                  })()}
                </td>
                <td><button onClick={() => desfazerImportacao(i.id!)}>Desfazer</button></td>
              </tr>
            ))}
          </tbody></table>
        )}
      </div>

    </>
  );
}
