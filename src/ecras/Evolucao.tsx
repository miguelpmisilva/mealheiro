import { useMemo } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { evolucao } from '../resumos/calculos';
import { ESTILO_TOOLTIP, euro, mesCurto, nomeMes, useDados, useTelemovel } from '../componentes/dados';
import { usePeriodo } from '../componentes/periodo';
import { irPara } from '../componentes/estado';
import { SeletorConta } from '../componentes/SeletorConta';
import { Barra, Bola } from '../componentes/Bola';

const EIXO = { fontSize: 11, stroke: '#97a19c', tickLine: false, axisLine: false } as const;

export function Evolucao() {
  const d = useDados();
  const p = usePeriodo();
  const telemovel = useTelemovel();
  const ev = useMemo(() => evolucao(d.movimentos, p.contaId, d.transfId), [d.movimentos, p.contaId, d.transfId]);
  if (!d.pronto) return null;
  if (!ev.meses.length) return <div className="cartao vazio">Ainda não há meses para comparar.</div>;

  const linhas = ev.porMes.map((r) => ({ mes: r.mes, Entrou: r.recebido, Saiu: r.gasto, diferenca: r.saldo }));
  const n = linhas.length;
  const mediaEntrou = linhas.reduce((s, x) => s + x.Entrou, 0) / n;
  const mediaSaiu = linhas.reduce((s, x) => s + x.Saiu, 0) / n;
  const melhor = [...linhas].sort((a, b) => b.diferenca - a.diferenca)[0];
  const pior = [...linhas].sort((a, b) => a.diferenca - b.diferenca)[0];
  const maisGasto = [...linhas].sort((a, b) => b.Saiu - a.Saiu)[0];
  const categorias = [...ev.media.keys()].filter((id) => (ev.media.get(id) ?? 0) > 0).sort((a, b) => ev.media.get(b)! - ev.media.get(a)!);
  const maxMedia = ev.media.get(categorias[0]) ?? 1;
  const barras = ev.porMes.map((r) => ({
    mes: r.mes,
    ...Object.fromEntries(categorias.map((id) => [d.categoria(id)?.nome ?? id, r.porCategoria.get(id) ?? 0])),
  }));
  const abrirMes = (mes: string) => { p.setEscolha(mes); irPara('inicio'); };

  return (
    <>
      <div className="filtros"><SeletorConta contas={d.contas} valor={p.contaId} onChange={p.setContaId} /></div>

      <section className="destaques">
        <div className="cartao"><span className="rotulo">Média que entra</span><strong className="positivo">{euro(mediaEntrou)}</strong><span className="vazio">por mês</span></div>
        <div className="cartao"><span className="rotulo">Média que sai</span><strong className="negativo">{euro(mediaSaiu)}</strong><span className="vazio">por mês</span></div>
        <button className="cartao" onClick={() => abrirMes(melhor.mes)}><span className="rotulo">Melhor mês</span><strong>{nomeMes(melhor.mes).split(' ')[0]}</strong><span className="positivo">{melhor.diferenca >= 0 ? 'sobraram ' : ''}{euro(melhor.diferenca)}</span></button>
        <button className="cartao" onClick={() => abrirMes(pior.mes)}><span className="rotulo">Pior mês</span><strong>{nomeMes(pior.mes).split(' ')[0]}</strong><span className="negativo">{euro(pior.diferenca)}</span></button>
        <button className="cartao" onClick={() => abrirMes(maisGasto.mes)}><span className="rotulo">Mês com mais gastos</span><strong>{nomeMes(maisGasto.mes).split(' ')[0]}</strong><span className="vazio">{euro(maisGasto.Saiu)}</span></button>
        <div className="cartao"><span className="rotulo">Meses com dados</span><strong>{n}</strong><span className="vazio">{mesCurto(linhas[0].mes)} a {mesCurto(linhas[n - 1].mes)}</span></div>
      </section>

      <section className="cartao">
        <h2>Entrou e saiu, mês a mês</h2>
        <ResponsiveContainer width="100%" height={230}>
          <BarChart data={linhas} margin={{ left: 0, right: 4, top: 8 }} barGap={2}>
            <CartesianGrid stroke="#2c3430" vertical={false} />
            <XAxis dataKey="mes" tickFormatter={mesCurto} {...EIXO} />
            <YAxis width={telemovel ? 40 : 56} tickFormatter={(v) => `${Math.round(Number(v))}`} {...EIXO} />
            <Tooltip {...ESTILO_TOOLTIP} formatter={(v) => euro(Number(v))} labelFormatter={(m) => nomeMes(String(m))} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar dataKey="Entrou" fill="#9be15d" radius={[4, 4, 0, 0]} />
            <Bar dataKey="Saiu" fill="#ff8a80" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </section>

      <section className="cartao">
        <h2>Tabela mês a mês</h2>
        <table className="tabela-meses">
          <thead><tr><th>Mês</th><th className="num">Entrou</th><th className="num">Saiu</th><th className="num">Diferença</th></tr></thead>
          <tbody>
            {[...linhas].reverse().map((x) => (
              <tr key={x.mes} onClick={() => abrirMes(x.mes)}>
                <td>{telemovel ? `${mesCurto(x.mes)} ${x.mes.slice(2, 4)}` : nomeMes(x.mes)}</td>
                <td className="num positivo">{euro(x.Entrou)}</td>
                <td className="num negativo">{euro(x.Saiu)}</td>
                <td className={`num ${x.diferenca >= 0 ? 'positivo' : 'negativo'}`}>{x.diferenca > 0 ? '+' : ''}{euro(x.diferenca)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="vazio">Toca num mês para ver o resumo dele.</p>
      </section>

      <section className="cartao">
        <h2>Quanto gastas por mês em cada categoria</h2>
        <ul className="linhas">
          {categorias.map((id) => {
            const cat = d.categoria(id);
            return (
              <li key={id}>
                <button className="linha" onClick={() => irPara(`categoria/${id}`)}>
                  <Bola categoria={cat} />
                  <span className="meio">
                    <span className="linha-topo"><span className="nome">{cat?.nome}</span><span className="valor">{euro(ev.media.get(id)!)}<small>/mês</small></span></span>
                    <Barra parte={ev.media.get(id)! / maxMedia} cor={cat?.cor} />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="cartao">
        <h2>Gastos por categoria ao longo dos meses</h2>
        <ResponsiveContainer width="100%" height={telemovel ? 320 : 300}>
          <BarChart data={barras} margin={{ left: 0, right: 4, top: 8 }}>
            <CartesianGrid stroke="#2c3430" vertical={false} />
            <XAxis dataKey="mes" tickFormatter={mesCurto} {...EIXO} />
            <YAxis width={telemovel ? 40 : 56} tickFormatter={(v) => `${Math.round(Number(v))}`} {...EIXO} />
            <Tooltip {...ESTILO_TOOLTIP} formatter={(v) => euro(Number(v))} labelFormatter={(m) => nomeMes(String(m))} />
            {categorias.map((id) => <Bar key={id} stackId="gastos" dataKey={d.categoria(id)?.nome ?? String(id)} fill={d.categoria(id)?.cor} />)}
          </BarChart>
        </ResponsiveContainer>
      </section>
    </>
  );
}
