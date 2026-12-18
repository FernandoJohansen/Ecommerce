#!/usr/bin/env bash
# Gera as variantes responsivas das fotos embutidas (src/assets/products).
# Rodar de frontend/:  bash scripts/gerar-variantes-imagens.sh
# Rerodar ao trocar uma foto de produto; os arquivos gerados sao sobrescritos.
# Usa apenas ferramentas do sistema (magick, avifenc); nenhuma dependencia npm.
#   produtos: <nome>-480.webp e <nome>-960.webp (nunca amplia)
#   hero (difusor_vidro3): tambem -480/-828 em .avif e -828 em .webp
set -euo pipefail

DIR="src/assets/products"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

for f in "$DIR"/*.jpeg; do
  stem=$(basename "$f" .jpeg)
  for w in 480 960; do
    magick "$f" -auto-orient -strip -resize "${w}x>" -quality 72 "$DIR/$stem-$w.webp"
  done
done

hero="$DIR/difusor_vidro3.jpeg"
for w in 480 828; do
  magick "$hero" -auto-orient -strip -resize "${w}x>" "$TMP/hero-$w.png"
  avifenc -q 45 -s 6 "$TMP/hero-$w.png" "$DIR/difusor_vidro3-$w.avif" >/dev/null
done
magick "$hero" -auto-orient -strip -resize "828x>" -quality 60 "$DIR/difusor_vidro3-828.webp"
echo "ok"
