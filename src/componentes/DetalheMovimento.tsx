import { useEffect, useState } from 'react';
import { apagarMovimentos, criarRegra, mudarCategoria, sugerirTextoRegra } from '../categorizacao/acoes';
import { dataNormal, euro, useDados } from './dados';
import { Bola } from './Bola';
import { EditorDivisao } from './EditorDivisao';
import { nomeDia } from './ListaMovimentos';

/** Ficha completa de um movimento, que sobe do fundo do ecrã. */
export function DetalheMovimento({ id, onFechar }: { id: number; onFechar: () => void }) {
  const d = useDados();
  const m = d.movimentos.find((x) => x.id === id);
  const [dividir, setDividir] = useState(false);
  const [regra, setRegra] = useState<{ texto: string; categoriaId: number }>();
  const [feito, setFeito] = useState('');

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onFechar();
    addEventListener('keydown', esc);
    document.body.classList.add('sem-scroll');
    return () => { removeEventListener('keydown', esc); document.body.classList.remove('sem-scroll'); };
  }, [onFechar]);

  if (!m) return null;
  const cat = d.categoria(m.categoriaId);
  const conta = d.contas.find((c) => c.id === m.contaId)?.nome;
  const par = m.parTransferenciaId ? d.movimentos.find((x) => x.id === m.parTransferenciaId) : undefined;
  const contaPar = par && d.contas.find((c) => c.id === par.contaId)?.nome;
  const mesmoComerciante = d.movimentos.filter((x) => x.comerciante === m.comerciante && x.comerciante && x.tipo === 'gasto');
  const totalComerciante = mesmoComerciante.reduce((s, x) => s - x.valor, 0);

  async function aoMudar(nova: number) {
    await mudarCategoria(m!, nova, d.transfId);
    setRegra({ texto: sugerirTextoRegra(m!.comerciante), categoriaId: nova });
    setFeito('');
  }

  return (
    <div className="folha-fundo" onClick={onFechar}>
      <div className="folha" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="pega" />
        <button className="fechar" onClick={onFechar} aria-label="Fechar">✕</button>

        <div className="folha-topo">
          <Bola categoria={cat} tamanho={56} />
          <div className="folha-nome">{m.comerciante || m.descricao}</div>
          <div className={`folha-valor ${m.valor > 0 ? 'positivo' : ''}`}>{m.valor > 0 ? '+' : ''}{euro(m.valor)}</div>
          <div className="vazio">{nomeDia(m.data)}</div>
        </div>

        <dl className="ficha">
          <div><dt>Categoria</dt><dd>
            <select value={m.categoriaId} onChange={(e) => aoMudar(Number(e.target.value))}>
              {d.categorias.map((c) => <option key={c.id} value={c.id}>{c.icone} {c.nome}</option>)}
            </select>
          </dd></div>
          {regra && (
            <div className="aviso">
              Pôr sempre na categoria <strong>{d.categoria(regra.categoriaId)?.nome}</strong> os movimentos com
              <input value={regra.texto} onChange={(e) => setRegra({ ...regra, texto: e.target.value })} />
              <span className="botoes">
                <button className="primario" onClick={async () => { await criarRegra(regra.texto, regra.categoriaId, d.porCategorizarId); setRegra(undefined); setFeito('Regra criada ✓'); }}>Sim, sempre</button>
                <button onClick={() => setRegra(undefined)}>Só este</button>
              </span>
            </div>
          )}
          {feito && <p className="positivo">{feito}</p>}
          <div><dt>Conta</dt><dd>{conta}</dd></div>
          <div><dt>Data</dt><dd>{dataNormal(m.data)}</dd></div>
          {m.saldo !== undefined && <div><dt>Saldo depois</dt><dd>{euro(m.saldo)}</dd></div>}
          <div><dt>Tipo</dt><dd>{m.tipo === 'gasto' ? 'Gasto' : m.tipo === 'rendimento' ? 'Entrada' : 'Entre as tuas contas (não conta)'}</dd></div>
          {par && <div><dt>Do outro lado</dt><dd>{contaPar}, {dataNormal(par.data)}, {euro(par.valor)}</dd></div>}
          {m.divisoes && (
            <div><dt>Dividido</dt><dd>{m.divisoes.map((x) => `${d.categoria(x.categoriaId)?.nome} ${euro(Math.abs(x.valor))}`).join(' + ')}</dd></div>
          )}
          {mesmoComerciante.length > 1 && (
            <div><dt>Neste sítio</dt><dd>{mesmoComerciante.length} vezes, {euro(totalComerciante)} no total</dd></div>
          )}
          <div className="descricao"><dt>Como aparece no extrato</dt><dd>{m.descricao}</dd></div>
        </dl>

        {dividir ? (
          <EditorDivisao movimento={m} categorias={d.categorias} onFechar={() => setDividir(false)} />
        ) : (
          <div className="folha-acoes">
            {m.tipo !== 'transferencia' && <button onClick={() => setDividir(true)}>Dividir por categorias</button>}
            <button className="perigo" onClick={async () => {
              if (!confirm('Apagar este movimento? Podes voltar a importá-lo do extrato.')) return;
              await apagarMovimentos([m.id!], d.porCategorizarId);
              onFechar();
            }}>Apagar</button>
          </div>
        )}
      </div>
    </div>
  );
}
