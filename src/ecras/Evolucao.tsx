import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { evolucao } from '../resumos/calculos';
import { ESTILO_TOOLTIP, euro, mesCurto, nomeMes, useDados, useTelemovel } from '../componentes/dados';
import { SeletorConta } from '../componentes/SeletorConta';

export function Evolucao() {
  const d = useDados();
  const telemovel = useTelemovel();
  const [contaId, setContaId] = useState<number>();
  const ev = useMemo(() => evolucao(d.movimentos, contaId, d.transfId), [d.movimentos, contaId, d.transfId]);
  if (!d.pronto) return null;
  if (!ev.meses.length) return <div className="cartao vazio">Ainda não há meses para comparar.</div>;

  const linhas = ev.porMes.map((r) => ({ mes: r.mes, Entradas: r.recebido, Saídas: r.gasto }));
  const categorias = [...ev.media.keys()].filter((id) => (ev.media.get(id) ?? 0) > 0).sort((a, b) => ev.media.get(b)! - ev.media.get(a)!);
  const barras = ev.porMes.map((r) => ({
    mes: r.mes,
    ...Object.fromEntries(categorias.map((id) => [d.categoria(id)?.nome ?? id, r.porCategoria.get(id) ?? 0])),
  }));

  return (
    <>
      <div className="filtros"><SeletorConta contas={d.contas} valor={contaId} onChange={setContaId} /></div>
      <div className="cartao">
        <h2>Entradas e saídas mês a mês</h2>
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={linhas} margin={{ left: 0, right: 8, top: 8 }}>
            <CartesianGrid stroke="#2c3430" vertical={false} /><XAxis dataKey="mes" tickFormatter={mesCurto} fontSize={12} stroke="#97a19c" tickLine={false} axisLine={false} /><YAxis width={telemovel ? 44 : 60} fontSize={12} stroke="#97a19c" tickLine={false} axisLine={false} tickFormatter={(v) => `${Math.round(Number(v))}`} />
            <Tooltip {...ESTILO_TOOLTIP} formatter={(v) => euro(Number(v))} labelFormatter={(m) => nomeMes(String(m))} /><Legend wrapperStyle={{ fontSize: 12 }} />
            <Line dataKey="Entradas" stroke="#9be15d" strokeWidth={3} dot={false} />
            <Line dataKey="Saídas" stroke="#ff8a80" strokeWidth={3} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="cartao">
        <h2>Gastos por categoria ao longo dos meses</h2>
        <ResponsiveContainer width="100%" height={telemovel ? 360 : 320}>
          <BarChart data={barras} margin={{ left: 0, right: 8, top: 8 }}>
            <CartesianGrid stroke="#2c3430" vertical={false} /><XAxis dataKey="mes" tickFormatter={mesCurto} fontSize={12} stroke="#97a19c" tickLine={false} axisLine={false} /><YAxis width={telemovel ? 44 : 60} fontSize={12} stroke="#97a19c" tickLine={false} axisLine={false} tickFormatter={(v) => `${Math.round(Number(v))}`} />
            <Tooltip {...ESTILO_TOOLTIP} formatter={(v) => euro(Number(v))} labelFormatter={(m) => nomeMes(String(m))} /><Legend wrapperStyle={{ fontSize: 12 }} />
            {categorias.map((id) => <Bar key={id} stackId={telemovel ? "gastos" : undefined} dataKey={d.categoria(id)?.nome ?? String(id)} fill={d.categoria(id)?.cor} />)}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="cartao">
        <h2>Média mensal por categoria</h2>
        <table><tbody>
          {categorias.map((id) => <tr key={id}><td>{d.categoria(id)?.nome}</td><td className="num">{euro(ev.media.get(id)!)}</td></tr>)}
        </tbody></table>
      </div>
    </>
  );
}
