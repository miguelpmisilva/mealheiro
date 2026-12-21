import { useState } from 'react';
import { db, exportarCopia, restaurarCopia } from '../db/baseDados';
import { criarRegra } from '../categorizacao/acoes';
import { useDados } from '../componentes/dados';

export function Definicoes() {
  const d = useDados();
  const [novaRegra, setNovaRegra] = useState({ texto: '', categoriaId: 0 });
  const [novaCategoria, setNovaCategoria] = useState('');

  if (!d.pronto) return null;
  return (
    <>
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
