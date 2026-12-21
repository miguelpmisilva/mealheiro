# Mealheiro

App pessoal de finanças para os extratos do **Moey** e da **Revolut**. Corre no próprio computador,
sem servidor nem contas: os dados ficam guardados no browser (IndexedDB) e nunca saem da máquina.

Esta é a **Fase 1 (MVP)** da especificação: importar, categorizar, corrigir, resumir e comparar meses.

## Como correr

Precisa de [Node.js](https://nodejs.org) 20 ou mais recente.

```bash
npm install
npm run dev        # abre em http://127.0.0.1:5173
npm test           # testes da lógica (normalização, regras, duplicados, transferências, resumos)
npm run build      # versão final em dist/
```

Para experimentar sem extratos reais, importa os ficheiros em `exemplos/`.

## No telemóvel

A app também pode ser publicada como site (GitHub Pages, ver `.github/workflows/publicar.yml`).
O site tem só o programa: os extratos e os movimentos ficam guardados em cada aparelho.
No iPhone: abrir o site no Safari → Partilhar → **Adicionar ao ecrã principal**.
Os dados do PC e do telemóvel não se sincronizam sozinhos: usa *Exportar cópia* num e *Restaurar* no outro,
ou importa os PDFs diretamente no telemóvel.

## Ecrãs

| Ecrã | O que tem |
|---|---|
| Resumo do mês | Recebido, gasto e saldo; donut por categoria; top 5 gastos; comparação com o mês anterior; seletor de mês e conta |
| Evolução | Linhas de entradas/saídas por mês, barras por categoria, média mensal |
| Movimentos | Pesquisa e filtros (mês, categoria, conta, valor); mudar a categoria na lista e criar a regra; dividir um movimento por várias categorias |
| Importar e regras | Carregar CSV/Excel/PDF, resultado da importação, desfazer, rever transferências, gerir categorias e regras, cópia de segurança |

## Estrutura

```
src/
  domain/          tipos (Movimento, Categoria, Regra, Importacao, Conta) e categorias iniciais
  db/              base de dados local (Dexie/IndexedDB), sementes, cópia de segurança
  importacao/      fluxo de dados: ler ficheiro → normalizar → remover duplicados → guardar
    bancos/        formatos de extrato do Moey e da Revolut (nomes das colunas)
  categorizacao/   limpeza do comerciante, regras (a mais específica ganha), correções
  transferencias/  deteção de transferências entre as minhas contas (pares ±3 dias, comissões)
  resumos/         cálculos do resumo do mês e da evolução (nada disto é guardado)
  ecras/           os quatro ecrãs
tests/             testes com Vitest
```

## Decisões tomadas

- **Stack**: React + Vite + TypeScript (a opção sugerida), Recharts, PapaParse, SheetJS e pdf.js.
- **Base de dados**: IndexedDB no browser, em vez de SQLite, para não precisar de servidor.
- **Valores**: euros com sinal (negativo = gasto); datas em AAAA-MM-DD.
- **Duplicados**: mesma conta, data, valor e descrição. Movimentos iguais dentro do mesmo ficheiro
  (ex.: dois cafés no mesmo dia) não se anulam.
- **Transferências próprias**: saída numa conta + entrada na outra, até 3 dias, valor igual ou com
  pequena diferença (até 0,50 € ou 2 %), que fica como gasto em *Comissões*. Com sinais claros
  ("top-up", "carregamento", "transferência", dígitos do cartão) é marcada sozinha; sem sinais vai
  para revisão. Cada confirmação vira pista para a próxima vez. MB WAY a terceiros conta como gasto.
- **Revolut**: só entram linhas com estado *COMPLETED*; a comissão da coluna *Fee* é somada à saída.

## Em aberto

- **Formatos reais dos extratos.** Os nomes das colunas em `src/importacao/bancos/formatos.ts` são um
  palpite (o da Revolut segue o export CSV habitual; o do Moey é genérico). Com um extrato real de
  cada banco ajusta-se ali. A leitura de PDF tenta linhas do tipo `DATA DESCRIÇÃO VALOR SALDO`.
- Sugestões por IA para descrições novas (opcional, desligado) ficam para depois.
- Fase 2 (orçamentos, subscrições, planos de poupança, fundo de emergência, dívidas) e Fase 3.

## Nota sobre o SheetJS

O pacote `xlsx` no npm (0.18.5) tem avisos de segurança conhecidos. Para uso pessoal, só com os teus
próprios extratos, o risco é baixo; se quiseres, troca pela versão oficial do site da SheetJS:
`npm i https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz`.
