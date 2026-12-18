---
phase: 15-qa-seo-polish
plan: 02
subsystem: frontend-images
tags: [images, srcset, webp, avif, perf]
requires: []
provides: [srcSetDaFoto, responsive image variants]
affects: [plans 15-04, 15-05 (callers move from supabaseSrcSet to srcSetDaFoto)]
tech-stack:
  added: []
  patterns: [import.meta.glob eager ?url for variants, pure srcset helpers]
key-files:
  created:
    - frontend/scripts/gerar-variantes-imagens.sh
    - frontend/src/lib/utils.test.ts
    - frontend/src/assets/products/*-480.webp, *-960.webp (30 files)
    - frontend/src/assets/products/difusor_vidro3-480.avif, -828.avif, -828.webp
  modified:
    - frontend/src/lib/utils.ts
    - frontend/src/lib/produto-imagens.ts
key-decisions:
  - "AVIF encoded with avifenc because ImageMagick here has no AVIF coder (WebP only)"
  - "import.meta.glob used instead of 30 explicit imports"
requirements-completed: [QA-04]
duration: 10min
completed: 2026-12-17
---

# Phase 15 Plan 02: Responsive image variants Summary

480w/960w WebP for all 15 bundled product photos, 480w/828w AVIF+WebP for the hero, and a tested `srcSetDaFoto(url)` helper covering bundled and Supabase photos.

## Tooling
magick, avifenc, vips on PATH; cwebp absent. `magick -list format` shows WEBP rw+ but no AVIF/HEIC, so hero AVIFs go through avifenc (-q 45) from a magick-resized PNG in a mktemp dir. No npm dependency added.

## Sizes (bytes)
Original JPEG vs 480 / 960 WebP: car_spray 152808 / 23166 / 59146; difusor_vidro1 110381 / 13682 / 36438; difusor_vidro3 148210 / 17996 / 55820; refil 107488 / 12644 / 30148; kit_lavabo1 85535 / 9370 / 24698 (others similar, ~85-85% smaller at 480w).
Hero: 480.avif 9799, 828.avif 22723, 480.webp 17996, 828.webp 37600 (existing 1066w avif 83839, webp 92918 untouched).

## Task commits
1. fdcffcc - generator script and variants
2. 4ec3839 - montarSrcSet/fotoSrcSet + 6 tests (RED confirmed first: module lacked exports)
3. dc17216 - srcSetDaFoto in produto-imagens.ts

## Deviations
- Plan said 16 `*-480.webp`; actual is 15 because the hero (difusor_vidro3) is one of the 15 product JPEGs, so it shares its 480 WebP (quality 72) with the product variant. Hero 828 WebP is q60 and 960 WebP exists for the product use.
- [Rule 3] Ran `bun install --frozen-lockfile` (node_modules missing); bun.lock unchanged.
- avifenc `--min/--max` flags deprecated; script uses `-q 45`.

## Verification
`bun test src/lib` 26 pass; `bun run lint` 0 errors (6 pre-existing warnings); `bun run build` ok; AVIF dimensions verified 480x720 and 828x1243 (ImageMagick cannot read AVIF).

## Known Stubs
None.

## Self-Check: PASSED
