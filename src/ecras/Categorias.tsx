import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  contarPorCategoria,
  entradasPorCategoria,
  gastosPorComerciante,
  mesAnterior,
  partesQueContam,
  resumoDoMes,
} from '../resumos/calculos';
import { ESTILO_TOOLTIP, euro, mesCurto, nomeMes, useDados } from '../componentes/dados';
import { usePeriodo } from '../componentes/periodo';
import { irPara } from '../componentes/estado';
import { SeletorMeses } from '../componentes/SeletorMeses';
import { SeletorConta } from '../componentes/SeletorConta';
import { Barra, Bola } from '../componentes/Bola';
import { ListaMovimentos } from '../componentes/ListaMovimentos';
import { DetalheMovimento } from '../componentes/DetalheMovimento';

/** Lista de categorias (gastos e entradas) ou o detalhe de uma, se a rota tiver o id. */
export function Categorias({ id }: { id?: number }) {
  return id === undefined ? <ListaCategorias /> : <DetalheCategoria id={id} />;
}

function ListaCategorias() {
  const d = useDados();
  const p = usePeriodo();
  if (!d.pronto) return null;
  const filtro = { mes: p.mes, contaId: p.contaId };
  const r = resumoDoMes(d.movimentos, filtro, d.transfId);
  const contagem = contarPorCategoria(d.movimentos, filtro, d.transfId);
  const gastos = [...r.porCategoria].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const entradas = [...entradasPorCategoria(d.movimentos, filtro, d.transfId)].sort((a, b) => b[1] - a[1]);
  const fatias = gastos.map(([id, v]) => ({ id, nome: d.categoria(id)?.nome ?? '?', valor: v, cor: d.categoria(id)?.cor ?? '#999' }));

  const linhas = (lista: [number, number][], total: number) => (
    <ul className="linhas">
      {lista.map(([id, valor]) => {
        const cat = d.categoria(id);
        return (
          <li key={id}>
            <button className="linha" onClick={() => irPara(`categoria/${id}`)}>
              <Bola categoria={cat} />
              <span className="meio">
                <span className="linha-topo"><span className="nome">{cat?.nome}</span><span className="valor">{euro(valor)}</span></span>
                <Barra parte={valor / (lista[0]?.[1] || 1)} cor={cat?.cor} />
                <span className="linha-baixo"><span>{contagem.get(id) ?? 0} movimentos</span><span>{Math.round((valor / (total || 1)) * 100)}%</span></span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );

  return (
    <>
      <div className="barra-periodo">
        <SeletorMeses meses={p.meses} valor={p.escolha} onChange={p.setEscolha} />
        <SeletorConta contas={d.contas} valor={p.contaId} onChange={p.setContaId} />
      </div>
      <section className="cartao">
        <div className="cartao-cabeca"><h2>Gastos</h2><strong className="negativo">{euro(r.gasto)}</strong></div>
        {fatias.length > 0 && (
          <div className="donut">
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={fatias} dataKey="valor" nameKey="nome" paddingAngle={2} cornerRadius={6} stroke="none" innerRadius={62} outerRadius={95}
                  onClick={(f) => irPara(`categoria/${(f as unknown as { id: number }).id}`)}>
                  {fatias.map((f) => <Cell key={f.id} fill={f.cor} />)}
                </Pie>
                <Tooltip {...ESTILO_TOOLTIP} formatter={(v) => euro(Number(v))} />
              </PieChart>
            </ResponsiveContainer>
            <div className="donut-centro"><span className="rotulo">{p.todos ? 'Tudo' : nomeMes(p.mes).split(' ')[0]}</span><strong>{euro(r.gasto)}</strong></div>
          </div>
        )}
        {linhas(gastos, r.gasto)}
      </section>
      {entradas.length > 0 && (
        <section className="cartao">
          <div className="cartao-cabeca"><h2>Entradas</h2><strong className="positivo">{euro(r.recebido)}</strong></div>
          {linhas(entradas, r.recebido)}
        </section>
      )}
      <p className="vazio centro">Para mudar nomes, cores ou regras das categorias, vai a <a href="#/mais">Mais</a>.</p>
    </>
  );
}

function DetalheCategoria({ id }: { id: number }) {
  const d = useDados();
  const p = usePeriodo();
  const [aberto, setAberto] = useState<number>();
  const cat = d.categoria(id);
  const filtro = { mes: p.mes, contaId: p.contaId };

  // Total desta categoria em cada mês (para o gráfico e a média)
  const porMes = useMemo(
    () => p.meses.map((mes) => ({ mes, valor: resumoDoMes(d.movimentos, { mes, contaId: p.contaId }, d.transfId).porCategoria.get(id) ?? 0 })),
    [p.meses, d.movimentos, p.contaId, d.transfId, id],
  );
  if (!d.pronto) return null;
  if (!cat) return <div className="cartao vazio">Categoria não encontrada. <a href="#/categorias">Voltar</a></div>;

  const doPeriodo = d.movimentos.filter(
    (m) => (!p.mes || m.data.startsWith(p.mes)) && (p.contaId === undefined || m.contaId === p.contaId) &&
      (m.categoriaId === id || m.divisoes?.some((x) => x.categoriaId === id)),
  );
  const total = doPeriodo.reduce((s, m) => s + (partesQueContam(m, d.transfId).filter((x) => x.categoriaId === id).reduce((a, x) => a + x.valor, 0)), 0);
  const ehGasto = total <= 0;
  const valorPeriodo = Math.abs(total);
  const comMovimentos = porMes.filter((x) => x.valor !== 0);
  const media = comMovimentos.length ? porMes.reduce((s, x) => s + x.valor, 0) / porMes.length : 0;
  const anterior = p.todos ? undefined : porMes.find((x) => x.mes === mesAnterior(p.mes))?.valor ?? 0;
  const lojas = gastosPorComerciante(d.movimentos, { ...filtro, categoriaId: id }, d.transfId);
  const maxLoja = lojas[0]?.total || 1;

  return (
    <>
      <button className="voltar" onClick={() => history.length > 1 ? history.back() : irPara('categorias')}>‹ Categorias</button>
      <section className="heroi heroi-cat">
        <Bola categoria={cat} tamanho={56} />
        <div className="rotulo">{cat.nome} · {p.todos ? 'desde o início' : nomeMes(p.mes)}</div>
        <div className="heroi-valor">{euro(valorPeriodo)}</div>
        <div className="heroi-contas">
          <span>{doPeriodo.length} movimentos</span>
          {ehGasto && <span>Média <strong>{euro(media)}</strong>/mês</span>}
          {ehGasto && anterior !== undefined && (
            <span className={valorPeriodo > anterior ? 'negativo' : 'positivo'}>
              {valorPeriodo > anterior ? '▲' : '▼'} {euro(Math.abs(valorPeriodo - anterior))} face ao mês anterior
            </span>
          )}
        </div>
      </section>

      <div className="barra-periodo">
        <SeletorMeses meses={p.meses} valor={p.escolha} onChange={p.setEscolha} />
        <SeletorConta contas={d.contas} valor={p.contaId} onChange={p.setContaId} />
      </div>

      {ehGasto && comMovimentos.length > 1 && (
        <section className="cartao">
          <h2>Mês a mês</h2>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={porMes} margin={{ left: 0, right: 4, top: 8 }}>
              <CartesianGrid stroke="#2c3430" vertical={false} />
              <XAxis dataKey="mes" tickFormatter={mesCurto} fontSize={11} stroke="#97a19c" tickLine={false} axisLine={false} />
              <YAxis width={40} fontSize={11} stroke="#97a19c" tickLine={false} axisLine={false} tickFormatter={(v) => `${Math.round(Number(v))}`} />
              <Tooltip {...ESTILO_TOOLTIP} formatter={(v) => euro(Number(v))} labelFormatter={(m) => nomeMes(String(m))} />
              <Bar dataKey="valor" name={cat.nome} radius={[6, 6, 0, 0]} onClick={(x) => p.setEscolha((x as unknown as { mes: string }).mes)}>
                {porMes.map((x) => <Cell key={x.mes} fill={x.mes === p.mes ? cat.cor : `${cat.cor}66`} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </section>
      )}

      {lojas.length > 0 && (
        <section className="cartao">
          <h2>Onde gastas mais</h2>
          <ul className="linhas">
            {lojas.slice(0, 10).map((l) => (
              <li key={l.comerciante} className="linha">
                <span className="meio">
                  <span className="linha-topo"><span className="nome">{l.comerciante}</span><span className="valor">{euro(l.total)}</span></span>
                  <Barra parte={l.total / maxLoja} cor={cat.cor} />
                  <span className="linha-baixo"><span>{l.vezes} {l.vezes === 1 ? 'vez' : 'vezes'} · em média {euro(l.total / l.vezes)}</span></span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="cartao">
        <h2>Movimentos</h2>
        <ListaMovimentos movimentos={doPeriodo} onAbrir={(m) => setAberto(m.id)} />
      </section>
      {aberto !== undefined && <DetalheMovimento id={aberto} onFechar={() => setAberto(undefined)} />}
    </>
  );
}
