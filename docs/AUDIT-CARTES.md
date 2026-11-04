# Audit : les meilleures applis de cartes hors ligne pour la rando (novembre 2026)

But : refaire la partie Parcours de Tempo pour qu'elle serve vraiment à randonner et courir sans réseau, en reprenant ce
qui marche chez les meilleures applis, et dire franchement ce qu'une appli web installée ne peut pas faire.

## Ce que font les meilleures

| | Wikiloc | Komoot | AllTrails | Gaia GPS | Organic Maps / Maps.me | OsmAnd |
|---|---|---|---|---|---|---|
| Télécharger la carte | par région, avec relief et points d'eau, refuges | par région (achat) | zone d'un parcours, ou zone de la carte (Plus) | **rectangle choisi sur la carte**, niveau de détail réglable | par pays ou région, petits fichiers | par région, plugins relief |
| Carte de rando | sentiers, sommets, sources | chemins colorés par revêtement | couches topo | dizaines de couches, courbes de niveau, ombrage | courbes de niveau, sentiers | courbes, ombrage, pistes |
| Tracer un itinéraire | non (on suit ceux des autres) | **planificateur par points**, collé aux chemins, profil, durée | sur le site | par points, collé aux sentiers | point A → B à pied, vélo | par points |
| Suivre un parcours | flèche de direction et boussole (Premium) | guidage vocal | navigation en carte | position sur la trace | guidage vocal | guidage |
| Alerte hors parcours | **alerte sonore** (Premium) | oui | **à 50 m**, notification, montre | oui | — | oui |
| Enregistrer sa sortie | oui, photos et points, hors ligne | oui | oui | oui | oui | oui |
| Profil d'altitude | oui | oui, D+ et D− | oui | oui | oui | oui |
| GPX | import / export | import / export | export | import / export | **import / export** | import / export |
| Recherche hors ligne | — | — | — | partielle | **oui, rapide** | oui |
| Parcours des autres | **la plus grande base** | « highlights » | grande base notée | — | — | — |
| Montre | Garmin, Apple Watch, Suunto | Garmin, Wahoo | Apple Watch | Garmin | — | Wear OS |

À retenir :
1. **Télécharger la zone qu'on voit, ou autour de soi**, avec la taille avant de lancer (Gaia GPS). Pas de liste de pays
   à deviner.
2. **Une seule carte, une feuille en bas** pour tout le reste (toutes les applis) : on ne cherche pas où sont les boutons.
3. **Tracer par points collés aux chemins**, avec le profil d'altitude, le D+ et la durée (Komoot).
4. **Suivre un parcours** avec la distance faite et restante, et une **alerte à 50 m** si on s'en écarte (AllTrails, Wikiloc).
5. **Enregistrer sa sortie** et l'exporter en GPX.
6. **Importer un GPX** (un parcours trouvé sur Wikiloc, un ami) et le suivre hors ligne.
7. **Relief** : ombrage et altitude même sans réseau, indispensable en montagne.
8. Les parcours balisés à proximité, quand on a du réseau (Wikiloc, AllTrails).

## Ce que Tempo avait (novembre 2026) et ce qui n'allait pas

- Parcours balisés d'OpenStreetMap, boucles sur mesure, GPX : bien, mais cachés dans Plan › Parcours.
- Cartes hors ligne par régions toutes faites (provinces belges, Népal) : il fallait deviner laquelle couvrait sa position,
  et rien ne montrait la carte une fois téléchargée (écran noir hors de la région).
- Itinéraire à un seul point d'arrivée, sans profil hors ligne ; pas de suivi d'un parcours, pas d'enregistrement,
  pas d'import GPX, pas de relief hors ligne.

## Ce que fait la refonte

- **Onglet « Parcours » dans la barre du bas**, carte plein écran, feuille du bas : Explorer · Itinéraire · Suivre /
  Enregistrer · Mes cartes · Mes parcours.
- **Télécharger la zone affichée ou autour de ma position** (5 à 50 km), n'importe où dans le monde, taille annoncée
  avant le téléchargement, reprise après coupure, mise à jour, suppression. Source : la carte du monde de Protomaps
  (OpenStreetMap), lue morceau par morceau par le serveur de Tempo ; seules les données de la zone sont copiées.
- **Relief hors ligne** (modèle de terrain public « Terrain Tiles ») : ombrage sur la carte, altitude, profil et D+ des
  itinéraires même sans réseau.
- **Itinéraire par points** collés aux chemins, sur le téléphone, profil d'altitude, durée selon ton allure ; boucles
  sur mesure ; GPX pour la montre.
- **Suivre** un parcours (tracé, importé ou balisé) : position, cap, distance faite et restante, **vibration et son à
  50 m** du parcours.
- **Enregistrer** sa sortie : distance, temps, D+, export GPX, liste « Mes parcours ».
- **Importer un GPX**.

## Limites d'une appli web installée (dites telles quelles)

- **Écran allumé** : sur iPhone comme sur Android, une appli web ne reçoit plus la position quand l'écran est verrouillé
  ou qu'on passe à une autre appli. Tempo garde l'écran allumé pendant le suivi et l'enregistrement (sur iPhone : iOS 18.4
  ou plus récent pour une appli installée). Pour une très longue journée, la montre reste le meilleur enregistreur.
- **Pas de base de parcours partagés** comme Wikiloc : on importe leurs GPX.
- **Guidage vocal tour par tour** : non ; une alerte quand on sort du parcours, oui.
- Relief : 30 m environ de précision horizontale, quelques mètres en altitude ; D+ approché.

## Sources

- [Wikiloc, fonctions de navigation](https://www.loc.wiki/outdoor-navigation-app)
- [AllTrails, alertes hors parcours (50 m)](https://support.alltrails.com/hc/en-us/articles/37213407013908-Wrong-turn-alerts)
- [Gaia GPS en mode hors ligne (Section Hiker)](https://sectionhiker.com/how-to-use-the-gaia-gps-smartphone-app-in-offline-mode/)
- [Organic Maps](https://organicmaps.app/)
- [Protomaps : téléchargements de la carte](https://docs.protomaps.com/basemaps/downloads) ·
  [Source Cooperative : Protomaps OpenStreetMap](https://source.coop/protomaps/openstreetmap)
- [Terrain Tiles (AWS Open Data)](https://registry.opendata.aws/terrain-tiles)
- [Screen Wake Lock dans les applis web](https://progressier.com/pwa-capabilities/screen-wake-lock)
- [Règlement des tuiles OpenStreetMap](https://operations.osmfoundation.org/policies/vector/)
