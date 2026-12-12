# 2e revue coach : 200 plans générés par le moteur de Tempo

- `recap.pdf` / `recap.html` : mode de lecture et tableau des 200 plans (liens vers les fiches).
- `plans-1.pdf` à `plans-4.pdf` (et `.html`) : fiches P001–P050, P051–P100, P101–P150, P151–P200. Chaque fiche donne
  toutes les entrées données au moteur, ce qu'il en déduit, les messages affichés, les garde-fous, le renfo et le plan jour par jour.
- `recap.csv` : une ligne par plan ; `entrees.json` : entrées exactes du moteur (et le niveau réel qui a servi à tirer
  les chronos de chaque coureur, `niveauReel`, jamais donné au moteur) ; `plans.json` : sorties brutes.
- `ANOMALIES.md` : incohérences repérées le 11 déc., ce qui est corrigé depuis et ce qui reste.

P001–P050 = les coureurs de la 1re revue (mêmes réponses), pour voir l'effet des corrections. P051–P200 = 150 nouveaux
coureurs fictifs tirés au sort avec une graine fixe (`scripts/revue-coach/profils-200.mjs`). Moteur : celui des corrections du
12 déc. 2026 (PLAN_V 18 ; 1re génération : `main` 73365c5 du 11 déc.), date de référence 8 déc. 2026. Rien n'est retouché après le moteur.

Régénérer : `node scripts/revue-coach/gen.mjs docs/revue-coach-200 --profils profils-200.mjs --par 50 && node scripts/revue-coach/pdf.mjs docs/revue-coach-200`
