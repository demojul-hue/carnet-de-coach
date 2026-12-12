// PDF du document de revue (A4 paysage) : node scripts/revue-coach/pdf.mjs [dossier]  (Chromium de Playwright)
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { resolve } from 'node:path';
const dir = resolve(process.argv[2] || 'docs/revue-coach');
const b = await chromium.launch(), p = await b.newPage();
import { readdirSync } from 'node:fs';
// plans.html, ou recap.html + plans-1.html, plans-2.html… (gen.mjs --par)
for (const f of readdirSync(dir).filter((x) => /^(plans(-\d+)?|recap)\.html$/.test(x))) {
await p.goto('file://' + dir + '/' + f, { waitUntil: 'load' });
await p.pdf({ path: dir + '/' + f.replace('.html', '.pdf'), format: 'A4', landscape: true, printBackground: true, margin: { top: '9mm', bottom: '9mm', left: '8mm', right: '8mm' },
  displayHeaderFooter: true, headerTemplate: '<span></span>', footerTemplate: '<div style="font-size:7px;width:100%;text-align:center;color:#777">Tempo · plans générés par le moteur · page <span class="pageNumber"></span>/<span class="totalPages"></span></div>' });
console.log('PDF →', dir + '/' + f.replace('.html', '.pdf'));
}
await b.close();
