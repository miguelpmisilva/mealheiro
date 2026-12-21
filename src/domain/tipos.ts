// Modelo de dados do Mealheiro (secção "Modelo de dados" da especificação).
// Os resumos não são guardados: calculam-se sempre a partir dos movimentos.

export type Banco = 'moey' | 'revolut';

/** gasto e rendimento contam no resumo; transferencia (entre as minhas contas) não conta. */
export type TipoMovimento = 'gasto' | 'rendimento' | 'transferencia';

export interface Conta {
  id?: number;
  /** Só um nome. Nunca guardar IBAN nem número de conta completo. */
  nome: string;
  banco: Banco;
}

export interface Categoria {
  id?: number;
  nome: string;
  cor: string;
  icone: string;
  /** Categorias de sistema que a lógica usa (não se podem apagar). */
  sistema?: 'por-categorizar' | 'transferencias-proprias' | 'rendimentos' | 'comissoes';
}

export interface Regra {
  id?: number;
  /** Texto procurado na descrição (sem distinguir maiúsculas nem acentos). */
  textoAProcurar: string;
  categoriaId: number;
  /** Maior = ganha. Por defeito, regras mais específicas (texto mais longo) ganham. */
  prioridade: number;
  /** Regra que marca o movimento como transferência própria (aprendida na revisão). */
  marcaTransferencia?: boolean;
}

export interface Importacao {
  id?: number;
  dataImportacao: string; // ISO
  ficheiro: string;
  banco: Banco;
  contaId: number;
  numMovimentos: number;
  numDuplicados: number;
}

/** Parte de um movimento dividido por várias categorias. */
export interface Divisao {
  categoriaId: number;
  valor: number; // mesmo sinal do movimento
}

export interface Movimento {
  id?: number;
  data: string; // AAAA-MM-DD
  /** Descrição original do extrato. */
  descricao: string;
  /** Nome do comerciante limpo (ex.: "Pingo Doce"). */
  comerciante: string;
  /** Euros com sinal: negativo = saída. */
  valor: number;
  saldo?: number;
  categoriaId: number;
  contaId: number;
  importacaoId: number;
  tipo: TipoMovimento;
  /** Id do movimento par, quando é uma transferência entre as minhas contas. */
  parTransferenciaId?: number;
  /** Transferência detetada com dúvidas: espera confirmação na revisão. */
  porRever?: boolean;
  divisoes?: Divisao[];
  /** Chave para remover duplicados: data|valor|descrição normalizada|conta. */
  chave: string;
}

/** Movimento lido do ficheiro, antes de ir para a base de dados. */
export interface MovimentoLido {
  data: string;
  descricao: string;
  valor: number;
  saldo?: number;
  /** O próprio extrato já diz que é dinheiro entre as minhas contas (ex.: ida para a poupança do Moey). */
  transferenciaPropria?: boolean;
}
