import { useEffect, useMemo, useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import {
  compararComAnterior,
  contasIncompletas,
  mesAnterior,
  mesesComMovimentos,
  movidoParaPoupanca,
  resumoDoMes,
  saldoNasContas,
  ultimoMesCompleto,
  verificarExtratos,
} from '../resumos/calculos';
import { dataCurta, dataNormal, euro, nomeMes, useDados, useTelemovel } from '../componentes/dados';
import { SeletorConta } from '../componentes/SeletorConta';

const TODOS = 'todos';

export function Resumo() {
  const d = useDados();
  const telemovel = useTelemovel();
  const meses = useMemo(() => mesesComMovimentos(d.movimentos), [d.movimentos]);
  const [escolha, setEscolha] = useState<string>();
  const [contaId, setContaId] = useState<number>();
  // Abre no último mês completo: um mês sem o extrato de uma das contas dá números enganadores
  useEffect(() => {
    if (!escolha && meses.length) setEscolha(ultimoMesCompleto(d.movimentos, d.contas.map((c) => c.id!)));
  }, [meses, escolha, d.movimentos, d.contas]);
  const verificacao = useMemo(() => verificarExtratos(d.movimentos), [d.movimentos]);

  if (!d.pronto) return null;
  if (!meses.length || !escolha)
    return (
      <div className="cartao vazio">
        Ainda não há movimentos. Começa por <a href="#/importar">importar um extrato</a> do Moey ou da Revolut.
      </div>
    );

  const todos = escolha === TODOS;
  const mes = todos ? '' : escolha;
  const atual = resumoDoMes(d.movimentos, { mes, contaId }, d.transfId);
  const anterior = todos ? undefined : resumoDoMes(d.movimentos, { mes: mesAnterior(mes), contaId }, d.transfId);
  const comparacao = anterior ? compararComAnterior(atual, anterior).filter((c) => c.diferenca !== 0) : [];
  const fatias = [...atual.porCategoria]
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([id, v]) => ({ nome: d.categoria(id)?.nome ?? '?', valor: v, cor: d.categoria(id)?.cor ?? '#999' }));
  const porRever = d.movimentos.filter((m) => m.porRever).length;
  const poupanca = movidoParaPoupanca(d.movimentos, { mes, contaId }, atual);
  const contasVistas = d.contas.filter((c) => contaId === undefined || c.id === contaId);
  const saldos = saldoNasContas(d.movimentos, contasVistas.map((c) => c.id!)).filter((s) => s.saldo !== undefined);
  const totalContas = saldos.reduce((s, x) => s + x.saldo!, 0);
  const nomeConta = (id: number) => d.contas.find((c) => c.id === id)?.nome;
  const periodo = todos ? `de ${nomeMes(meses[0])} a ${nomeMes(meses[meses.length - 1])}` : `em ${nomeMes(mes)}`;
  const incompletas = todos ? [] : contasIncompletas(d.movimentos, mes, contasVistas.map((c) => c.id!));
  const problemas =
    verificacao.extratos.filter((e) => e.linhasQueNaoBatem > 0).length + verificacao.lacunas.length;

  return (
    <>
      <div className="filtros">
        <select className="seletor-mes" value={escolha} onChange={(e) => setEscolha(e.target.value)}>
          <option value={TODOS}>Todos os meses</option>
          {[...meses].reverse().map((m) => <option key={m} value={m}>{nomeMes(m)}</option>)}
        </select>
        <SeletorConta contas={d.contas} valor={contaId} onChange={setContaId} />
      </div>
      {incompletas.length > 0 && (
        <div className="aviso">
          ⚠ {nomeMes(mes)} está incompleto: só tenho movimentos{' '}
          {incompletas.map((c, i) => (
            <span key={c.contaId}>{i > 0 && ' e '}do {nomeConta(c.contaId)} de {dataNormal(c.primeira)} a {dataNormal(c.ultima)}</span>
          ))}
          . Os números deste mês não estão completos: faltam movimentos que não estão nos extratos importados.
        </div>
      )}
      {porRever > 0 && (
        <div className="aviso">
          Há {porRever} movimentos de transferência por confirmar. <a href="#/importar">Rever agora</a>
        </div>
      )}
      <div className="numeros">
        <div className="cartao numero"><div className="rotulo">Entrou</div><div className="valor positivo">{euro(atual.recebido)}</div></div>
        <div className="cartao numero"><div className="rotulo">Saiu</div><div className="valor negativo">{euro(atual.gasto)}</div></div>
        <div className="cartao numero saldo">
          <div className="rotulo">Entrou − saiu</div>
          <div className={`valor ${atual.saldo >= 0 ? 'positivo' : 'negativo'}`}>{atual.saldo > 0 ? '+' : ''}{euro(atual.saldo)}</div>
          <div className="explicacao">
            {atual.saldo >= 0
              ? `Recebeste mais ${euro(atual.saldo)} do que gastaste ${periodo}.`
              : `Gastaste mais ${euro(-atual.saldo)} do que recebeste ${periodo}.`}
            {poupanca < 0 && ` Puseste ${euro(-poupanca)} na poupança${contaId !== undefined ? ' ou noutra conta tua' : ''}.`}
            {poupanca > 0 && ` Tiraste ${euro(poupanca)} da poupança${contaId !== undefined ? ' ou de outra conta tua' : ''}.`}
            {todos && ` Em média, ${euro(atual.saldo / meses.length)} por mês.`}
          </div>
        </div>
      </div>

      <div className="cartao contas">
        <div className="contas-topo">
          <h2>Dinheiro nas contas</h2>
          <span className="valor-contas">{euro(totalContas)}</span>
        </div>
        <div className="contas-lista">
          {saldos.map((s) => (
            <div key={s.contaId}><span>{nomeConta(s.contaId)}</span><strong>{euro(s.saldo!)}</strong><span className="vazio">extrato até {dataNormal(s.data!)}</span></div>
          ))}
        </div>
        <p className="explicacao">
          É o saldo final do extrato mais recente de cada conta (sem a poupança). Não é o mesmo que "entrou − saiu",
          que só mostra quanto entrou e saiu {periodo}.
        </p>
        <p className={problemas ? 'negativo' : 'positivo'} style={{ margin: '8px 0 0', fontSize: 14 }}>
          {problemas
            ? <>⚠ Há extratos cujos saldos não batem. <a href="#/importar">Ver o quê</a></>
            : verificacao.extratos.length === 1
              ? '✓ Conferi o extrato linha a linha: os saldos batem certo.'
              : `✓ Conferi ${verificacao.extratos.length} extratos linha a linha: os saldos batem todos certo.`}
        </p>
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
              <tr key={f.nome}>
                <td><span style={{ color: f.cor }}>●</span> {f.nome}</td>
                {todos && <td className="num vazio">{euro(f.valor / meses.length)}/mês</td>}
                <td className="num">{euro(f.valor)}</td>
              </tr>
            ))}
          </tbody></table>
        </div>
        <div className="cartao">
          <h2>Top 5 maiores gastos</h2>
          <table><tbody>
            {atual.top5.map((m) => (
              <tr key={m.id}><td className="vazio sem-quebra">{todos ? dataNormal(m.data) : dataCurta(m.data)}</td><td>{m.comerciante}</td><td className="num">{euro(-m.valor)}</td></tr>
            ))}
          </tbody></table>
          {!todos && (
            <>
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
            </>
          )}
        </div>
      </div>
    </>
  );
}
