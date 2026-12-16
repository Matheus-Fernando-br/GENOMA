# Colégio Genoma Timóteo — Gerador de Relatórios

Aplicação web (Next.js 15 + React 19 + Tailwind CSS 4) para preencher os formulários institucionais da
Rede Genoma e gerar o documento final em PDF, fiel aos modelos oficiais `.docx`.

## Pacote Office (Ferramentas)

Rota `/pacote-office`, com **Word**, **Excel** e **Apresentações** gratuitos (WordCraft, GridCraft e DeckCraft, da
[ArtCraft](https://getartcraft.com/apps), licença MIT ou Apache-2.0). Cada cartão baixa o instalador direto.

- Por enquanto só a versão **Windows (64 bits)** — o aviso aparece escrito antes do botão. Quem acessa de **Mac, Linux
  ou celular** vê, no lugar do botão, um link para a página do programa no site da ArtCraft.
- Os arquivos são os lançamentos oficiais, sem alteração; o SHA256 de cada um aparece no cartão ("Verificar o arquivo").
- Dados, versões e links: `src/tools/office.ts`. Licenças: `public/office/licencas/`.
- **Origem do download:** por padrão, os botões apontam para os lançamentos oficiais da ArtCraft. Para servir uma cópia
  hospedada neste repositório, rode uma vez `./scripts/publicar-office.sh` (cria a Release `pacote-office-v1`; precisa do
  GitHub CLI logado) e defina `NEXT_PUBLIC_OFFICE_SOURCE=espelho` no ambiente do site (Vercel).
  Os instaladores não ficam no código do Git porque o GitHub recusa arquivos acima de 100 MB (o do WordCraft tem 133 MB).

## Cronograma de Estudos (Setor de Psicologia)

Primeira seção da tela inicial. A psicologia preenche **nome**, **turma** e a **rotina de cada dia da semana**
(segunda a sexta); o documento "Cronograma Semanal de Estudos" é montado na hora, ao lado do formulário, no
mesmo estilo de caderno do modelo (folha 16:9).

- Cada dia tem uma lista de horários: início, fim (opcional) e atividade. Novos formulários já vêm com o modelo-base
  (aula, almoço, jantar/lanche, dormir) em todos os dias.
- Atalhos de atividades, **Copiar um dia para os outros dias** e **Ordenar por horário**. O documento sai sempre
  em ordem de horário e as atividades em caixa-alta.
- Horários digitados em 24 h: `1330` vira `13:30`. Até 14 linhas por dia.
- O PDF sai pela impressão do navegador ("Salvar como PDF"); o papel já vem no formato 16:9, sem margens.

## Modelos disponíveis

| Modelo | Páginas | Fonte do documento |
| --- | --- | --- |
| Solicitação e Autorização de Evento | 4 | Outfit |
| Solicitação de Compra, Serviço ou Reforma | 2 | Calibri (com Carlito, de métricas idênticas, como alternativa) |

## Leitor de código de barras (webcam)

Rota `/leitor-codigo-barras`, também exibida como card na tela inicial (seção **Ferramentas**).

- Abre a webcam, lê o código em tempo real e mostra o número. **Copiar número** envia o valor para a área de
  transferência; **Escanear novamente** reinicia a leitura.
- **Boletos bancários (ITF, 44 dígitos):** leitor próprio (`src/lib/barcode-scan.ts`), que mede as barras com
  precisão de sub-pixel, aceita a moldura da tabela colada no código, lê código inclinado ou de cabeça para baixo
  e funciona com barras de ~1,5 px. Além do número, mostra a **linha digitável** (47 dígitos) e o **valor**.
- **Só devolve o que pode ser conferido:** o boleto só é aceito se o dígito verificador (módulo 11) estiver correto;
  leituras sem checksum são descartadas, para nunca exibir um número errado.
- **Outros formatos:** EAN-13/8, UPC-A/E, Code 128/39/93 e Codabar, pela biblioteca ZXing.
- **Duas opções:** "Usar a webcam" ou "Enviar uma foto" (clicar ou arrastar a imagem). A foto aparece no painel com o
  selo "Código lido!"; **Escanear novamente** limpa a foto e o resultado.
- Com mais de uma câmera, aparece um seletor (a escolha fica salva no navegador).
- A câmera exige **HTTPS** (a Vercel já fornece) ou `localhost`, e a permissão do usuário no navegador.
- Nada é enviado nem armazenado em servidor: a leitura acontece no navegador.

## Como funciona a fidelidade ao modelo

- Cada página é uma folha A4 fixa (794 × 1123 px a 96 dpi = 210 × 297 mm).
- Todos os elementos (logo, faixas verdes, traços, caixas de seleção, rodapé) são posicionados de forma
  absoluta, com coordenadas medidas nos `.docx` originais. O texto é posicionado pela linha de base, como no Word.
- O que você digita é escrito **sobre os traços do modelo** e nunca empurra o layout. Se um texto não couber,
  o campo fica vermelho no formulário e aparece um aviso — o documento não se deforma.
- O PDF sai pela impressão do navegador (“Salvar como PDF”), com `@page { size: A4; margin: 0 }`: texto
  vetorial e selecionável, sem páginas extras.
- Também é possível imprimir o modelo **em branco** para preencher à mão (`/relatorios/<modelo>/modelo`).
- O rascunho de cada formulário fica salvo no navegador (localStorage) até ser limpo.

## Rodar localmente

```bash
npm install
npm run dev        # http://localhost:3000
npm run lint       # checagem de tipos
npm test           # testes do leitor de código de barras e da validação de boletos
npm run build      # build de produção
```

## Estrutura

```
src/
  app/                         rotas (dashboard, /relatorios/[slug], /relatorios/[slug]/modelo)
  components/
    ReportCard.tsx             card reutilizável (título, descrição, imagem)
    SiteHeader.tsx             cabeçalho com a logo
    form/ReportForm.tsx        formulário dinâmico gerado a partir do schema
    workspace/                 tela de preenchimento, pré-visualização e impressão
    document/primitives.tsx    primitivas do documento A4 (Txt, HLine, CheckBox, Fill, RuledFill…)
    scanner/BarcodeScanner.tsx leitor de código de barras pela webcam
    office/OfficeDownloads.tsx página de downloads do Pacote Office
  lib/barcode-scan.ts          leitor ITF (boletos) próprio
  lib/boleto.ts                dígito verificador, linha digitável e valor do boleto
  lib/read-barcode.ts          junta o leitor próprio e o ZXing
tests/                         testes automatizados (node:test)
  tools/registry.ts            ferramentas exibidas como cards (ex.: leitor de código de barras)
  reports/
    registry.ts                lista de relatórios exibidos na tela inicial
    cronograma/                formulário próprio (CronogramaForm), documento 16:9 e lógica dos horários (schedule.ts)
    evento/                    schema (index.ts) + documento (EventoDocument.tsx)
    compra/                    schema (index.ts) + documento (CompraDocument.tsx)
public/brand/                  logotipos
public/reports/                ícones dos cards
```

## Cadastrar um novo relatório

1. Crie `src/reports/<nome>/index.ts` exportando um `ReportDefinition` com `slug`, `title`, `description`,
   `image` (foto/ícone em `public/`), as seções/campos do formulário e o componente `Document`.
2. Crie o componente do documento usando as primitivas de `components/document/primitives.tsx`.
3. Adicione-o ao array em `src/reports/registry.ts`. O card aparece automaticamente na tela inicial.

Para exibir só um card (sem formulário), o componente `ReportCard` recebe apenas `title`, `description`,
`image` e `href`.

## Publicar no GitHub e na Vercel

### Opção A — script automático

```bash
./scripts/deploy.sh https://github.com/<usuario>/<repositorio>.git
```

O script inicializa o Git (se preciso), define a branch `main`, roda checagem de tipos e build, faz o commit,
o `push` para `main` e o deploy de produção com a Vercel CLI.

### Opção B — passo a passo

```bash
# 1. Repositório
git init
git branch -M main
git remote add origin https://github.com/<usuario>/<repositorio>.git
git add -A
git commit -m "Gerador de relatórios do Colégio Genoma Timóteo"
git push -u origin main

# 2. Deploy pela Vercel CLI
npm i -g vercel
vercel login
vercel link          # cria ou associa o projeto
vercel --prod        # deploy de produção
```

### Opção C — integração GitHub ↔ Vercel (deploy automático a cada push)

1. Em <https://vercel.com/new>, importe o repositório do GitHub.
2. A Vercel detecta o Next.js automaticamente (build `next build`, nenhuma variável de ambiente é necessária).
3. A partir daí, todo `push` na `main` gera um deploy de produção e cada pull request ganha uma URL de preview.

Para GitLab, o fluxo é o mesmo: troque a URL do `remote` e importe o projeto do GitLab na Vercel.

## Frequência (login, professores e coordenação)

Sistema de frequência escolar em `/frequencia`, com API própria em `backend/` (Fastify + Postgres/Supabase).

- **Professor**: usuário + senha = data de nascimento (DDMMAAAA). Escolhe turma e dia, lança P/F/J e gera o relatório semanal (A4).
- **Coordenação**: painel do dia (quem lançou e quem não), semana, faltas; gerência de professores, alunos, turmas, dias sem aula e **importação do PDF "Alunos por Turma"** a cada trimestre. Quem sai da lista fica *inativo*; a frequência dele **nunca é apagada**.
- Segurança: senhas só em bcrypt, JWT de 12 h, limite de tentativas de login, RLS ligada no Supabase (sem políticas: só a API acessa).

### Rodar localmente
```bash
cd backend && npm ci && npm run dev      # API em :4000 (banco em memória se não houver DATABASE_URL)
npm run dev                              # site em :3000 (usa .env.development → http://localhost:4000)
```
Testes da API: `cd backend && npm test`.

### Publicar
1. **API (Render)**: `render.yaml` (pasta `backend`, plano free). Variáveis: `DATABASE_URL` (Supabase), `JWT_SECRET`, `COORD_USER`, `COORD_PASSWORD`, `CORS_ORIGINS`. As tabelas são criadas sozinhas na primeira subida.
2. **Site (Vercel)**: defina `NEXT_PUBLIC_API_URL` com a URL da API e, opcionalmente, `NEXT_PUBLIC_AUTHOR_SITE` (link do portfólio no cabeçalho).
