# Colégio Genoma Timóteo — Gerador de Relatórios

Aplicação web (Next.js 15 + React 19 + Tailwind CSS 4) para preencher os formulários institucionais da
Rede Genoma e gerar o documento final em PDF, fiel aos modelos oficiais `.docx`.

## Modelos disponíveis

| Modelo | Páginas | Fonte do documento |
| --- | --- | --- |
| Solicitação e Autorização de Evento | 4 | Outfit |
| Solicitação de Compra, Serviço ou Reforma | 2 | Calibri (com Carlito, de métricas idênticas, como alternativa) |

## Leitor de código de barras (webcam)

Rota `/leitor-codigo-barras`, também exibida como card na tela inicial (seção **Ferramentas**).

- Abre a webcam, lê o código em tempo real (biblioteca ZXing, funciona em Chrome, Edge, Firefox e Safari) e mostra o número.
- **Copiar número** envia o valor para a área de transferência; **Escanear novamente** reinicia a leitura.
- Formatos: EAN-13/8, UPC-A/E, Code 128/39/93, ITF (inclui o código de 44 dígitos do boleto) e Codabar.
- Só aceita um código após 2 leituras idênticas seguidas, para evitar números lidos errados.
- Com mais de uma câmera, aparece um seletor (a escolha fica salva no navegador).
- A câmera exige **HTTPS** (a Vercel já fornece) ou `localhost`, e a permissão do usuário no navegador.
- Os dados lidos não saem do navegador: nada é enviado ou armazenado em servidor.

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
  tools/registry.ts            ferramentas exibidas como cards (ex.: leitor de código de barras)
  reports/
    registry.ts                lista de relatórios exibidos na tela inicial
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
