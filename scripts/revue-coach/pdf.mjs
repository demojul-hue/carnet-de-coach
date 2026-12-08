// PDF du document de revue (A4 paysage) : node scripts/revue-coach/pdf.mjs [dossier]  (Chromium de Playwright)
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { resolve } from 'node:path';
const dir = resolve(process.argv[2] || 'docs/revue-coach');
const b = await chromium.launch(), p = await b.newPage();
await p.goto('file://' + dir + '/plans.html', { waitUntil: 'load' });
await p.pdf({ path: dir + '/plans.pdf', format: 'A4', landscape: true, printBackground: true, margin: { top: '9mm', bottom: '9mm', left: '8mm', right: '8mm' },
  displayHeaderFooter: true, headerTemplate: '<span></span>', footerTemplate: '<div style="font-size:7px;width:100%;text-align:center;color:#777">Tempo · 50 plans générés par le moteur · page <span class="pageNumber"></span>/<span class="totalPages"></span></div>' });
await b.close();
console.log('PDF →', dir + '/plans.pdf');
