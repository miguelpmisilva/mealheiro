import { arredondar, normalizarTexto } from '../importacao/normalizar';

// Transferências entre as minhas contas (ex.: carregar a Revolut com o cartão do Moey).

export interface MovimentoParaPar {
  id: number;
  contaId: number;
  data: string;
  valor: number;
  descricao: string;
}

export interface PistasProprias {
  /** O meu nome, como aparece nos extratos. */
  nome?: string;
  /** Últimos dígitos dos meus cartões. */
  digitosCartoes?: string[];
  /** Textos aprendidos em confirmações anteriores. */
  textosAprendidos?: string[];
}

export interface ParTransferencia {
  saidaId: number;
  entradaId: number;
  /** alta → marcado sozinho; duvida → vai para a revisão. */
  confianca: 'alta' | 'duvida';
  /** Diferença entre saída e entrada (taxa do carregamento), conta como gasto em Comissões. */
  comissao: number;
}

export const DIAS_MAXIMOS = 3;
/** Diferença máxima aceite como comissão: 0,50 € ou 2 % do valor. */
const comissaoMaxima = (valor: number) => Math.max(0.5, Math.abs(valor) * 0.02);

/** Sinais fortes: dizem claramente que o dinheiro foi para outra conta minha. */
const FORTES = ['CARREGAMENTO', 'TOP-UP', 'TOP UP', 'TOPUP', 'REVOLUT', 'MOEY'];
/** Sinais fracos: "transferência" sozinha também aparece em pagamentos a outras pessoas. */
const FRACOS = ['TRANSFERENCIA', 'TRANSF', 'TRF'];

/**
 * Transferência de/para outra pessoa: o extrato mostra o nome de quem envia ou recebe e não sou eu.
 * Ex.: "Trf imediata ANTONIO ...", "Transferência imediata intrabancária de BEATRIZ ...",
 * "Carregamento de JOAO ...", "IPS/R3100000001-AFONSO SILVA".
 */
const RE_CONTRAPARTE =
  /(?:TRF IMEDIATA|INTRABANCARIA DE|SEPA\+? PARA|BENEF DIFERENTES|CARREGAMENTO DE|IPS\/R\d+-)\s*([A-Z][A-Z .]{2,})/;

export function eDeTerceiro(descricao: string, pistas: PistasProprias = {}) {
  if (!pistas.nome) return false;
  const m = normalizarTexto(descricao).match(RE_CONTRAPARTE);
  return !!m && !contemNome(m[1], pistas.nome);
}

/** 0 = nenhum sinal, 1 = sinal fraco, 2 = sinal forte. */
export function sinalProprio(descricao: string, pistas: PistasProprias = {}): 0 | 1 | 2 {
  const d = normalizarTexto(descricao);
  if (eDeTerceiro(descricao, pistas)) return 0;
  if (FORTES.some((p) => d.includes(p))) return 2;
  if (pistas.nome && contemNome(d, pistas.nome)) return 2;
  if (pistas.digitosCartoes?.some((x) => x && d.includes(x))) return 2;
  if (pistas.textosAprendidos?.some((t) => d.includes(normalizarTexto(t)))) return 2;
  if (/MB ?WAY/.test(d)) return 0; // MB WAY a amigos conta como gasto
  if (FRACOS.some((p) => d.includes(p))) return 1;
  return 0;
}

/**
 * Os extratos cortam os nomes ("ANA SOUSA E", "ANA MARIA PEREIRA DE").
 * Conta como o meu nome se tiver o primeiro nome e pelo menos mais um dos apelidos.
 */
export function contemNome(descricaoNormalizada: string, nome: string) {
  const partes = normalizarTexto(nome).split(' ').filter((p) => p.length >= 3);
  if (!partes.length) return false;
  const palavras = new Set(descricaoNormalizada.split(/[^A-Z]+/));
  if (!palavras.has(partes[0])) return false;
  return partes.length === 1 || partes.slice(1).some((p) => palavras.has(p));
}

export const temSinalProprio = (descricao: string, pistas: PistasProprias = {}) => sinalProprio(descricao, pistas) > 0;

function diasEntre(a: string, b: string) {
  return Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000;
}

/**
 * Procura pares saída/entrada em contas diferentes, com valor igual ou quase (comissão)
 * e até 3 dias de diferença. Cada movimento entra no máximo num par; ganha o par mais próximo.
 */
export function detetarTransferencias(movs: MovimentoParaPar[], pistas: PistasProprias = {}): ParTransferencia[] {
  const saidas = movs.filter((m) => m.valor < 0);
  const entradas = movs.filter((m) => m.valor > 0);
  const candidatos: Array<ParTransferencia & { custo: number }> = [];

  for (const s of saidas) {
    for (const e of entradas) {
      if (s.contaId === e.contaId) continue;
      const dias = diasEntre(s.data, e.data);
      if (dias > DIAS_MAXIMOS) continue;
      const comissao = arredondar(Math.abs(s.valor) - e.valor);
      if (comissao < 0 || comissao > comissaoMaxima(s.valor)) continue;
      // Dinheiro de/para outra pessoa nunca é transferência entre as minhas contas
      if (eDeTerceiro(s.descricao, pistas) || eDeTerceiro(e.descricao, pistas)) continue;
      const a = sinalProprio(s.descricao, pistas);
      const b = sinalProprio(e.descricao, pistas);
      // Com valores diferentes (comissão), os dois lados têm de parecer uma transferência ou carregamento
      if (comissao > 0 && (a === 0 || b === 0)) continue;
      const sinais = a + b;
      // Marcado sozinho só com um sinal forte; o resto vai para a revisão
      const confianca = a === 2 || b === 2 ? 'alta' : 'duvida';
      if (sinais === 0 && comissao > 0) continue; // sem sinais e com valores diferentes: provavelmente não é par
      candidatos.push({ saidaId: s.id, entradaId: e.id, confianca, comissao, custo: dias + comissao - sinais * 10 });
    }
  }

  candidatos.sort((a, b) => a.custo - b.custo);
  const usados = new Set<number>();
  const pares: ParTransferencia[] = [];
  for (const { custo: _custo, ...c } of candidatos) {
    if (usados.has(c.saidaId) || usados.has(c.entradaId)) continue;
    usados.add(c.saidaId).add(c.entradaId);
    pares.push(c);
  }
  return pares;
}
