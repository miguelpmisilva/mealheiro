import { useEffect, useMemo, useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { compararComAnterior, mesAnterior, mesesComMovimentos, resumoDoMes } from '../resumos/calculos';
import { dataCurta, euro, nomeMes, useDados, useTelemovel } from '../componentes/dados';
import { SeletorConta } from '../componentes/SeletorConta';

export function Resumo() {
  const d = useDados();
  const telemovel = useTelemovel();
  const meses = useMemo(() => mesesComMovimentos(d.movimentos), [d.movimentos]);
  const [mes, setMes] = useState<string>();
  const [contaId, setContaId] = useState<number>();
  useEffect(() => { if (!mes && meses.length) setMes(meses[meses.length - 1]); }, [meses, mes]);

  if (!d.pronto) return null;
  if (!meses.length || !mes)
    return (
      <div className="cartao vazio">
        Ainda não há movimentos. Começa por <a href="#/importar">importar um extrato</a> do Moey ou da Revolut.
      </div>
    );

  const atual = resumoDoMes(d.movimentos, { mes, contaId }, d.transfId);
  const anterior = resumoDoMes(d.movimentos, { mes: mesAnterior(mes), contaId }, d.transfId);
  const comparacao = compararComAnterior(atual, anterior).filter((c) => c.diferenca !== 0);
  const fatias = [...atual.porCategoria]
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([id, v]) => ({ nome: d.categoria(id)?.nome ?? '?', valor: v, cor: d.categoria(id)?.cor ?? '#999' }));
  const porRever = d.movimentos.filter((m) => m.porRever).length;

  return (
    <>
      <div className="filtros">
        <select className="seletor-mes" value={mes} onChange={(e) => setMes(e.target.value)}>
          {[...meses].reverse().map((m) => <option key={m} value={m}>{nomeMes(m)}</option>)}
        </select>
        <SeletorConta contas={d.contas} valor={contaId} onChange={setContaId} />
      </div>
      {porRever > 0 && (
        <div className="aviso">
          Há {porRever} movimentos de transferência por confirmar. <a href="#/importar">Rever agora</a>
        </div>
      )}
      <div className="numeros">
        <div className="cartao numero"><div className="rotulo">Recebido</div><div className="valor positivo">{euro(atual.recebido)}</div></div>
        <div className="cartao numero"><div className="rotulo">Gasto</div><div className="valor negativo">{euro(atual.gasto)}</div></div>
        <div className="cartao numero saldo"><div className="rotulo">Saldo do mês</div><div className={`valor ${atual.saldo >= 0 ? 'positivo' : 'negativo'}`}>{euro(atual.saldo)}</div></div>
      </div>
      <div className="grelha2">
        <div className="cartao">
          <h2>Gastos por categoria</h2>
          <ResponsiveContainer width="100%" height={telemovel ? 200 : 260}>
            <PieChart>
              <Pie data={fatias} dataKey="valor" nameKey="nome" paddingAngle={2} cornerRadius={6} stroke="none" innerRadius={telemovel ? 50 : 60} outerRadius={telemovel ? 85 : 100}>
                {fatias.map((f) => <Cell key={f.nome} fill={f.cor} />)}
              </Pie>
              <Tooltip formatter={(v) => euro(Number(v))} />
            </PieChart>
          </ResponsiveContainer>
          <table><tbody>
            {fatias.map((f) => (
              <tr key={f.nome}><td><span style={{ color: f.cor }}>●</span> {f.nome}</td><td className="num">{euro(f.valor)}</td></tr>
            ))}
          </tbody></table>
        </div>
        <div className="cartao">
          <h2>Top 5 maiores gastos</h2>
          <table><tbody>
            {atual.top5.map((m) => (
              <tr key={m.id}><td className="vazio sem-quebra">{dataCurta(m.data)}</td><td>{m.comerciante}</td><td className="num">{euro(-m.valor)}</td></tr>
            ))}
          </tbody></table>
          <h2 style={{ marginTop: 20 }}>Face a {nomeMes(mesAnterior(mes))}</h2>
          {comparacao.length === 0 ? <p className="vazio">Sem dados do mês anterior.</p> : (
            <table><tbody>
              {comparacao.map((c) => (
                <tr key={c.categoriaId}>
                  <td>{d.categoria(c.categoriaId)?.nome}</td>
                  <td className={`num ${c.diferenca > 0 ? 'negativo' : 'positivo'}`}>{c.diferenca > 0 ? '+' : ''}{euro(c.diferenca)}</td>
                </tr>
              ))}
            </tbody></table>
          )}
        </div>
      </div>
    </>
  );
}
