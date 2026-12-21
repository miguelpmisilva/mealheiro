import { useMemo, useState } from 'react';
import {
  compararComAnterior,
  contarPorCategoria,
  contasIncompletas,
  mesAnterior,
  movidoParaPoupanca,
  resumoDoMes,
  saldoNasContas,
  verificarExtratos,
} from '../resumos/calculos';
import { dataNormal, euro, nomeMes, useDados } from '../componentes/dados';
import { usePeriodo } from '../componentes/periodo';
import { irPara } from '../componentes/estado';
import { SeletorMeses } from '../componentes/SeletorMeses';
import { SeletorConta } from '../componentes/SeletorConta';
import { Barra, Bola } from '../componentes/Bola';
import { ListaMovimentos } from '../componentes/ListaMovimentos';
import { DetalheMovimento } from '../componentes/DetalheMovimento';

/** Ecrã principal: o dinheiro que tens, o mês em números, onde gastaste e os últimos movimentos. */
export function Inicio() {
  const d = useDados();
  const p = usePeriodo();
  const [aberto, setAberto] = useState<number>();
  const verificacao = useMemo(() => verificarExtratos(d.movimentos), [d.movimentos]);

  if (!d.pronto) return null;
  if (!p.meses.length)
    return (
      <div className="cartao vazio">
        Ainda não há movimentos. Começa por <a href="#/mais">importar um extrato</a> do Moey ou da Revolut.
      </div>
    );

  const { mes, todos, contaId } = p;
  const filtro = { mes, contaId };
  const atual = resumoDoMes(d.movimentos, filtro, d.transfId);
  const anterior = todos ? undefined : resumoDoMes(d.movimentos, { mes: mesAnterior(mes), contaId }, d.transfId);
  const comparacao = new Map(anterior ? compararComAnterior(atual, anterior).map((c) => [c.categoriaId, c]) : []);
  const contagem = contarPorCategoria(d.movimentos, filtro, d.transfId);
  const categorias = [...atual.porCategoria].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const poupanca = movidoParaPoupanca(d.movimentos, filtro, atual);
  const contasVistas = d.contas.filter((c) => contaId === undefined || c.id === contaId);
  const saldos = saldoNasContas(d.movimentos, contasVistas.map((c) => c.id!)).filter((s) => s.saldo !== undefined);
  const total = saldos.reduce((s, x) => s + x.saldo!, 0);
  const nomeConta = (id: number) => d.contas.find((c) => c.id === id)?.nome;
  const incompletas = todos ? [] : contasIncompletas(d.movimentos, mes, contasVistas.map((c) => c.id!));
  const problemas = verificacao.extratos.filter((e) => e.linhasQueNaoBatem > 0).length + verificacao.lacunas.length;
  const nMeses = todos ? p.meses.length : 1;
  const periodo = todos ? 'desde o início' : `em ${nomeMes(mes)}`;
  const doPeriodo = d.movimentos.filter((m) => (!mes || m.data.startsWith(mes)) && (contaId === undefined || m.contaId === contaId));
  const nGastos = doPeriodo.filter((m) => m.tipo === 'gasto').length;
  const dias = todos ? Math.max(1, new Set(doPeriodo.map((m) => m.data)).size) : new Date(Number(mes.slice(0, 4)), Number(mes.slice(5)), 0).getDate();
  const porRever = d.movimentos.filter((m) => m.porRever).length;
  const maxCat = categorias[0]?.[1] ?? 1;

  return (
    <>
      {/* Saldo, como na app do banco */}
      <section className="heroi">
        <div className="rotulo">Dinheiro nas contas</div>
        <div className="heroi-valor">{euro(total)}</div>
        <div className="heroi-contas">
          {saldos.map((s) => (
            <span key={s.contaId}>{nomeConta(s.contaId)} <strong>{euro(s.saldo!)}</strong></span>
          ))}
        </div>
        <div className="heroi-nota">
          {problemas
            ? <a href="#/mais" className="negativo">⚠ Há extratos cujos saldos não batem</a>
            : <>✓ Saldos conferidos · último extrato a {dataNormal(saldos.map((s) => s.data!).sort().pop() ?? '')}</>}
        </div>
      </section>

      <div className="barra-periodo">
        <SeletorMeses meses={p.meses} valor={p.escolha} onChange={p.setEscolha} />
        <SeletorConta contas={d.contas} valor={contaId} onChange={p.setContaId} />
      </div>

      {incompletas.length > 0 && (
        <div className="aviso">
          ⚠ {nomeMes(mes)} está incompleto: só tenho movimentos{' '}
          {incompletas.map((c, i) => (
            <span key={c.contaId}>{i > 0 && ' e '}do {nomeConta(c.contaId)} de {dataNormal(c.primeira)} a {dataNormal(c.ultima)}</span>
          ))}.
        </div>
      )}
      {porRever > 0 && (
        <div className="aviso">Há {porRever} transferências por confirmar. <a href="#/mais">Rever agora</a></div>
      )}

      {/* O período em números */}
      <section className="cartao">
        <div className="cartao-cabeca">
          <h2>{todos ? 'Desde o início' : nomeMes(mes)}</h2>
          <span className="vazio">{nGastos} gastos</span>
        </div>
        <div className="entrou-saiu">
          <div>
            <div className="rotulo">Entrou</div>
            <div className="grande positivo">{euro(atual.recebido)}</div>
          </div>
          <div>
            <div className="rotulo">Saiu</div>
            <div className="grande negativo">{euro(atual.gasto)}</div>
          </div>
        </div>
        <Barra parte={atual.recebido ? atual.gasto / atual.recebido : 1} cor={atual.gasto > atual.recebido ? 'var(--negativo)' : 'var(--destaque)'} />
        <p className="frase">
          {atual.saldo >= 0
            ? <>Sobraram <strong className="positivo">{euro(atual.saldo)}</strong> {periodo}.</>
            : <>Gastaste mais <strong className="negativo">{euro(-atual.saldo)}</strong> do que recebeste {periodo}.</>}
          {poupanca < 0 && <> Puseste {euro(-poupanca)} na poupança.</>}
          {poupanca > 0 && <> Tiraste {euro(poupanca)} da poupança.</>}
        </p>
        <div className="mini-numeros">
          <div><span className="rotulo">Gasto por dia</span><strong>{euro(atual.gasto / dias)}</strong></div>
          {todos
            ? <div><span className="rotulo">Gasto por mês</span><strong>{euro(atual.gasto / nMeses)}</strong></div>
            : anterior && (
              <div>
                <span className="rotulo">Face a {nomeMes(mesAnterior(mes)).split(' ')[0]}</span>
                <strong className={atual.gasto > anterior.gasto ? 'negativo' : 'positivo'}>
                  {atual.gasto > anterior.gasto ? '▲ ' : '▼ '}{euro(Math.abs(atual.gasto - anterior.gasto))}
                </strong>
              </div>
            )}
          <div><span className="rotulo">Maior gasto</span><strong>{atual.top5[0] ? euro(-atual.top5[0].valor) : '—'}</strong></div>
        </div>
      </section>

      {/* Onde gastaste */}
      <section className="cartao">
        <div className="cartao-cabeca">
          <h2>Onde gastaste</h2>
          <a href="#/categorias">Ver categorias ›</a>
        </div>
        {categorias.length === 0 && <p className="vazio">Sem gastos neste período.</p>}
        <ul className="linhas">
          {categorias.map(([id, valor]) => {
            const cat = d.categoria(id);
            const c = comparacao.get(id);
            return (
              <li key={id}>
                <button className="linha" onClick={() => irPara(`categoria/${id}`)}>
                  <Bola categoria={cat} />
                  <span className="meio">
                    <span className="linha-topo">
                      <span className="nome">{cat?.nome ?? '?'}</span>
                      <span className="valor">{euro(valor)}</span>
                    </span>
                    <Barra parte={valor / maxCat} cor={cat?.cor} />
                    <span className="linha-baixo">
                      <span>{contagem.get(id) ?? 0} movimentos · {Math.round((valor / atual.gasto) * 100)}%</span>
                      {c && c.diferenca !== 0 && (
                        <span className={c.diferenca > 0 ? 'negativo' : 'positivo'}>{c.diferenca > 0 ? '▲' : '▼'} {euro(Math.abs(c.diferenca))}</span>
                      )}
                      {todos && <span>{euro(valor / nMeses)}/mês</span>}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Maiores gastos */}
      {atual.top5.length > 0 && (
        <section className="cartao">
          <h2>Maiores gastos</h2>
          <ListaMovimentos movimentos={atual.top5} onAbrir={(m) => setAberto(m.id)} />
        </section>
      )}

      {/* Últimos movimentos */}
      <section className="cartao">
        <div className="cartao-cabeca">
          <h2>Últimos movimentos</h2>
          <a href="#/movimentos">Ver todos ›</a>
        </div>
        <ListaMovimentos movimentos={doPeriodo.slice(0, 8)} onAbrir={(m) => setAberto(m.id)} />
      </section>

      {aberto !== undefined && <DetalheMovimento id={aberto} onFechar={() => setAberto(undefined)} />}
    </>
  );
}
