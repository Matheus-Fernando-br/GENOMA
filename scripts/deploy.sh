#!/usr/bin/env bash
# Publica o projeto no GitHub (branch main) e faz o deploy de produção na Vercel.
# Uso: ./scripts/deploy.sh https://github.com/<usuario>/<repositorio>.git
set -euo pipefail

REMOTE_URL="${1:-}"

if [ ! -d .git ]; then
  git init
fi
git branch -M main

if [ -n "$REMOTE_URL" ]; then
  if git remote get-url origin >/dev/null 2>&1; then
    git remote set-url origin "$REMOTE_URL"
  else
    git remote add origin "$REMOTE_URL"
  fi
fi

npm ci
npm run lint
npm run build

git add -A
git commit -m "Atualiza gerador de relatórios do Colégio Genoma Timóteo" || echo "Nada novo para commitar."
git push -u origin main

# Deploy pela Vercel CLI (na primeira vez, `vercel link` pergunta a conta e o projeto).
npx --yes vercel@latest link --yes
npx --yes vercel@latest deploy --prod
