/** Ícones simples de traço, desenhados à mão para não precisar de mais bibliotecas. */
const CAMINHOS = {
  resumo: 'M3 12a9 9 0 1 0 9-9v9z M14 3.3A9 9 0 0 1 20.7 10H14z',
  evolucao: 'M3 20h18 M5 16l4-5 4 3 6-8',
  movimentos: 'M8 6h13 M8 12h13 M8 18h13 M3.5 6h.01 M3.5 12h.01 M3.5 18h.01',
  importar: 'M12 3v12 M7 10l5 5 5-5 M4 17v3h16v-3',
  categorias: 'M3 12V4h8l10 10-8 8z M7.5 7.5h.01',
  mais: 'M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z',
  definicoes: 'M4 6h10 M18 6h2 M4 12h4 M12 12h8 M4 18h12 M20 18h0 M16 4v4 M10 10v4 M16 16v4',
} as const;
export type NomeIcone = keyof typeof CAMINHOS;

export function Icone({ nome, tamanho = 20 }: { nome: NomeIcone; tamanho?: number }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={CAMINHOS[nome]} />
    </svg>
  );
}
