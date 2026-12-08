# Revue coach : 50 plans générés par le moteur de Tempo

- `plans.pdf` / `plans.html` : récapitulatif, puis une fiche par profil (entrées données au moteur, ce qu'il en déduit,
  messages affichés, garde-fous, plan jour par jour avec allures et cardio de chaque semaine).
- `recap.csv` : une ligne par profil (s'ouvre dans un tableur).
- `entrees.json` : entrées exactes du moteur pour chaque profil (dont les séances de montre simulées) ; `plans.json` : sorties brutes.
- `ANOMALIES.md` : incohérences repérées en générant, non corrigées.

Profils fictifs, définis dans `scripts/revue-coach/profils.mjs`. Rien n'est retouché après le moteur.
Régénérer : `node scripts/revue-coach/gen.mjs && node scripts/revue-coach/pdf.mjs` (date de référence fixe : 8 déc. 2026).
