#!/usr/bin/env bash
# Copia os instaladores do Pacote Office (WordCraft, GridCraft, DeckCraft — Windows x64) dos lançamentos
# oficiais da ArtCraft para uma Release DESTE repositório, para o site baixar de uma cópia sua.
#
# Antes: instale o GitHub CLI (https://cli.github.com) e faça `gh auth login`.
# Uso:   ./scripts/publicar-office.sh            (publica em Matheus-Fernando-br/GENOMA)
#        ./scripts/publicar-office.sh --dry-run  (só baixa e confere os arquivos)
# Depois: no Vercel, defina a variável NEXT_PUBLIC_OFFICE_SOURCE=espelho e faça um novo deploy.
set -euo pipefail

REPO="Matheus-Fernando-br/GENOMA"
TAG="pacote-office-v1"
APPS=("wordcraft 0.20.2" "gridcraft 0.20.0" "deckcraft 0.20.0")
DRY=0
[ "${1:-}" = "--dry-run" ] && DRY=1

sha() { if command -v sha256sum >/dev/null; then sha256sum "$1" | cut -d' ' -f1; else shasum -a 256 "$1" | cut -d' ' -f1; fi; }

DIR="${CACHE_DIR:-$(mktemp -d)}"
mkdir -p "$DIR"
cd "$DIR"
FILES=()

for entry in "${APPS[@]}"; do
  app="${entry% *}"; ver="${entry#* }"
  base="https://github.com/storytold/$app/releases/download/v$ver"
  msi="$app-$ver-windows-x64.msi"

  curl -fsSL "$base/SHA256SUMS.txt" -o "$app-SHA256SUMS.txt"
  want="$(grep " $msi\$" "$app-SHA256SUMS.txt" | cut -d' ' -f1)"
  [ -n "$want" ] || { echo "Checksum de $msi não encontrado" >&2; exit 1; }

  if [ ! -f "$msi" ] || [ "$(sha "$msi")" != "$want" ]; then
    echo "Baixando $msi ..."
    curl -fL --retry 3 -o "$msi" "$base/$msi"
  fi
  [ "$(sha "$msi")" = "$want" ] || { echo "SHA256 DIFERENTE em $msi — abortando" >&2; exit 1; }
  echo "OK  $msi  ($want)"

  for lic in LICENSE-MIT LICENSE-APACHE; do
    curl -fsSL "https://raw.githubusercontent.com/storytold/$app/main/$lic" -o "$app-$lic.txt"
    FILES+=("$app-$lic.txt")
  done
  FILES+=("$msi")
done

sha256sum_all() { for f in "$@"; do echo "$(sha "$f")  $f"; done; }
sha256sum_all *.msi > SHA256SUMS.txt
FILES+=("SHA256SUMS.txt")

cat > notes.md <<'NOTES'
Instaladores para **Windows (64 bits)** do pacote de escritório do Colégio Genoma Timóteo.
Cópias **sem alteração** dos lançamentos oficiais da ArtCraft (https://getartcraft.com/apps), conferidas pelo SHA256 publicado por eles.

| Programa | Substitui | Versão | Origem |
| --- | --- | --- | --- |
| WordCraft | Word | 0.20.2 | https://github.com/storytold/wordcraft |
| GridCraft | Excel | 0.20.0 | https://github.com/storytold/gridcraft |
| DeckCraft | PowerPoint | 0.20.0 | https://github.com/storytold/deckcraft |

Software livre sob **MIT ou Apache-2.0** (textos nos arquivos `*-LICENSE-*.txt`). Direitos de ArtCraft / Storyteller.
Mac e Linux: https://getartcraft.com/apps
NOTES

if [ "$DRY" = 1 ]; then
  echo "Dry-run: arquivos conferidos em $DIR (nada foi publicado)."
  exit 0
fi

gh release create "$TAG" --repo "$REPO" --title "Pacote Office (Windows)" --notes-file notes.md "${FILES[@]}"
echo
echo "Publicado: https://github.com/$REPO/releases/tag/$TAG"
echo "Agora defina NEXT_PUBLIC_OFFICE_SOURCE=espelho no Vercel e faça um novo deploy."
