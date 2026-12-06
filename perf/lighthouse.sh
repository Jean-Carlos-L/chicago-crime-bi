#!/usr/bin/env bash
# RE-07: carga del dashboard con Lighthouse (escritorio y móvil), 3 corridas cada uno.
# Uso: SITE_URL=https://xxxx.cloudfront.net perf/lighthouse.sh   (o make perf-lighthouse)
# Reporta la mediana de FCP, LCP y TTI; umbral < 3.0 s en cada métrica.
set -euo pipefail
SITE_URL="${SITE_URL:-https://d2n4kygwbzab9x.cloudfront.net}"
RUNS="${RUNS:-3}"
OUT="$(cd "$(dirname "$0")" && pwd)/results/lighthouse"
mkdir -p "$OUT"
# Usa Chrome del sistema o, si no hay, el Chromium que instaló Playwright
if [[ -z "${CHROME_PATH:-}" ]]; then
  CHROME_PATH="$(ls -d ~/.cache/ms-playwright/chromium-*/chrome-linux/chrome 2>/dev/null | tail -1)"
  export CHROME_PATH
fi

for form in desktop mobile; do
  preset=(); [[ $form == desktop ]] && preset=(--preset=desktop)
  for i in $(seq 1 "$RUNS"); do
    echo "Lighthouse $form corrida $i/$RUNS…"
    npx --yes lighthouse@12 "$SITE_URL" "${preset[@]}" --only-categories=performance \
      --output=json --output=html --output-path="$OUT/${form}-$i" \
      --chrome-flags="--headless=new --no-sandbox" --quiet
  done
done

node - "$OUT" "$RUNS" <<'JS'
const fs = require("fs");
const [dir, runs] = process.argv.slice(2);
const med = (xs) => xs.sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const result = {};
let ok = true;
for (const form of ["desktop", "mobile"]) {
  const reps = [...Array(+runs)].map((_, i) => JSON.parse(fs.readFileSync(`${dir}/${form}-${i + 1}.report.json`)));
  const m = (id) => med(reps.map((r) => r.audits[id].numericValue)) / 1000;
  const row = { FCP_s: m("first-contentful-paint"), LCP_s: m("largest-contentful-paint"),
    TTI_s: m("interactive"), score: med(reps.map((r) => r.categories.performance.score * 100)) };
  result[form] = row;
  const pass = row.FCP_s < 3 && row.LCP_s < 3 && row.TTI_s < 3;
  ok &&= pass;
  console.log(`${pass ? "OK   " : "FALLA"} ${form.padEnd(8)} FCP ${row.FCP_s.toFixed(2)} s  LCP ${row.LCP_s.toFixed(2)} s  TTI ${row.TTI_s.toFixed(2)} s  puntaje ${row.score}`);
}
fs.writeFileSync(`${dir}/../re07_lighthouse.json`, JSON.stringify(result, null, 2));
process.exit(ok ? 0 : 1);
JS
