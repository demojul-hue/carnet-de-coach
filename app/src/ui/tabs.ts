// @ts-nocheck — module issu du découpage automatique ; les types seront ajoutés progressivement.
import { SOURCES, cite } from '../core/sources';
import { $, DAY, LANG, MON, MONL, css, dFmt, esc, fP, fT, nf0, nf1, nf2, nm, pc, timeFor, velAtVO2 } from '../core/util';
import { MMS_T } from '../core/fit';
import { axisStyle, frame, measure, showTip } from './charts';
import { ZN, insertClair, kpi, status, thr } from './render';
import { bindExplain, predExplain, shoesCard, statusCard, vmaCard } from './extras';
import { bindBody, bodyBlock, tanksBlock, zoneStairs } from './illustrations';
import { assessmentCard, glance, watchCard } from './watch';
import { CHARTS } from './explain';

export function renderReference(A){
  $('#reference').innerHTML=`
  <div class="tabhead"><span class="eyebrow">Référence · ce qui change peu</span><h2>Tes repères</h2>
  <p class="lede">Tes zones, tes seuils et tes allures. Ils bougent lentement : ils sont ici pour être consultés, pas surveillés.</p></div>
  <div class="g12">
   ${kpi({plain:`Ton cœur monte au maximum à ${nf0.format(A.hrMax)} battements par minute : toutes tes zones en dépendent.`,k:'FC max',v:nf0.format(A.hrMax),unit:'bpm',d:`${A.hrMaxSrc==='mesurée'?'Mesurée dans tes sorties (24 mois)':A.hrMaxSrc==='saisie'?'Saisie dans le profil':'Estimée'} · formule : ${nf0.format(A.hrMaxPred)} bpm`,state:'info',stateTxt:`FC repos ${A.hrRest} bpm`,
     exp:`Base des zones cardiaques. Une FC max mesurée en course vaut mieux qu’une formule : ${A.p.sex==='F'?'206 − 0,88 × âge chez la femme':'208 − 0,7 × âge chez l’homme'} a une erreur de ±10 bpm ${cite(A.p.sex==='F'?'gulati2010':'tanaka2001')}.`})}
  </div>

  <div class="tabhead"><span class="eyebrow">Plages d’intensité</span><h2>Tes 5 zones</h2>
  <p class="lede">Échelle à 5 zones de Seiler (Olympiatoppen) en % de la FC max ${cite('seiler2010')}. ${A.paceSrc==='fc'?`Les allures Z1–Z2 viennent de ta propre relation FC–allure mesurée sur ${A.hrReg.n} sorties récentes (corrélation ${nf2.format(A.hrReg.r)}) ; celles de Z3 à Z5 des allures de course de ton VDOT ${nf1.format(A.vdot)} (marathon, seuil, VO2max) ${cite('daniels')}.`:`Allures tirées de ton VDOT ${nf1.format(A.vdot)} : allures de course de Daniels pour Z3–Z5, approximation de ses tables pour Z1–Z2 ${cite('daniels')}. Avec un cardio, elles seraient calées sur ta propre relation FC–allure.`} Les seuils VT1 et VT2 sont les deux bornes physiologiques du modèle à 3 zones.</p></div>
  <div class="card s12"><div class="tw"><table class="zt"><thead><tr><th>Zone</th><th class="n">Cœur (bpm)</th><th class="n">Allure (/km)</th><th class="n">Ressenti /10</th><th>Test de la parole</th><th>À quoi elle sert</th></tr></thead><tbody>
   ${ZN.map((z,i)=>{const lo=i===0?Math.round(0.60*A.hrMax):A.zoneBpm[i-1],hi=i===4?A.hrMax:A.zoneBpm[i]-1;const pcts=[['60','72'],['72','82'],['82','87'],['87','92'],['92','100']][i];const vo=[['50','65'],['66','80'],['81','87'],['88','93'],['94','100']][i];const la=['0,8–1,5','1,5–2,5','2,5–4','4–6','6–10'][i];const rpe=['1–2','3–4','5–6','7–8','9–10'][i];const talk=['Tu discutes sans effort','Phrases complètes','Phrases courtes','Quelques mots','Impossible de parler'][i];
     return`<tr><td><span class="zswatch" style="background:var(--z${i+1})"></span><span class="zname">${z.n}</span><div class="small muted" style="margin-left:22px">${z.p}</div></td><td class="n">${lo}–${hi}</td><td class="n">${fP(A.zonePace[i][0])}–${fP(A.zonePace[i][1])}</td><td class="n">${rpe}</td><td>${talk}</td><td>${z.use}</td></tr>`}).join('')}
  </tbody></table></div><details class="how" style="margin-top:6px"><summary class="small" style="cursor:pointer;font-weight:600;color:var(--ink-2)">+ Détails physiologiques (% FC max, % VO2max, lactate)</summary><div class="tw"><table><thead><tr><th>Zone</th><th class="n">% FC max</th><th class="n">% VO2max</th><th class="n">Lactate</th></tr></thead><tbody>${['Z1','Z2','Z3','Z4','Z5'].map((z,i)=>`<tr><td>${z}</td><td class="n">${['60–72','72–82','82–87','87–92','92–100'][i]} %</td><td class="n">${['50–65','66–80','81–87','88–93','94–100'][i]} %</td><td class="n">${['0,8–1,5','1,5–2,5','2,5–4','4–6','6–10'][i]} mmol/L</td></tr>`).join('')}</tbody></table></div></details><p class="cap">Ressenti sur l’échelle de Borg CR10 ${cite('borg1982')} ; test de la parole validé comme repère des seuils ventilatoires ${cite('foster2018')}. FC max ${A.hrMax} bpm (${A.hrMaxSrc}). Les zones FC et allure se recoupent bien sur terrain plat et au frais. Par chaleur ou en côte, fie-toi à la FC pour Z1–Z3, à l’allure pour Z4–Z5 (la FC réagit avec retard sur les fractions courtes).</p></div>
  <div class="g12">
   <div class="card s4"><h3>Seuil aérobie · VT1</h3><span class="kpi"><span class="v">${A.zoneBpm[1]}<small>bpm</small></span></span><p class="small">≈ ${fP(A.zonePace[1][0])}/km. Au-dessus, le lactate commence à monter. Plafond de tes footings et de tes sorties longues ${cite('seiler2010')}.</p></div>
   <div class="card s4"><h3>Seuil anaérobie · VT2</h3><span class="kpi"><span class="v">${A.zoneBpm[2]}–${A.zoneBpm[3]}<small>bpm</small></span></span><p class="small">≈ ${fP(thr(A))}/km${A.cs&&!A.csLow?' (vitesse critique)':' (allure seuil Daniels)'}. Limite du domaine sévère : au-dessus, la fatigue s’accumule jusqu’à l’arrêt ${cite('jones2017')}.</p></div>
   <div class="card s4"><h3>VMA · vVO2max</h3><span class="kpi"><span class="v">${nf1.format(velAtVO2(A.vdot)*0.06)}<small>km/h</small></span></span><p class="small">${fP(A.paces.I)}/km. Vitesse à 100 % de VO2max, tenable ~6 à 10 min ${cite('daniels')}.</p></div>
  </div>
  <div class="card s12"><h3>Allures d’entraînement Daniels</h3><p class="cap">Les 5 allures de référence de Daniels pour ton VDOT ${cite('daniels')}${A.paceSrc==='fc'?' ; l’allure E est calée sur ta FC réelle':''}.</p><div class="tw"><table><thead><tr><th>Allure</th><th class="n">/km</th><th>Ce que c’est</th><th>Usage</th></tr></thead><tbody>
   <tr><td><b>E · Easy</b></td><td class="n">${fP(A.paces.E[0])}–${fP(A.paces.E[1])}</td><td>${A.paceSrc==='fc'?'Ton allure sous VT1 (FC '+A.zoneBpm[0]+'–'+A.zoneBpm[1]+')':'≈ 59–74 % VO2max'}</td><td>Footings, sortie longue, récupération. La majorité du volume.</td></tr>
   <tr><td><b>M · Marathon</b></td><td class="n">${fP(A.paces.M)}</td><td>Allure marathon prédite par ton VDOT</td><td>Blocs de 20 à 60 min, souvent en fin de sortie longue.</td></tr>
   <tr><td><b>T · Threshold</b></td><td class="n">${fP(A.paces.T)}</td><td>Allure tenable ~60 min en course</td><td>Tempo de 20 min ou fractions de 5 à 10 min, récup. 1 min. Max ~10 % du volume hebdo.</td></tr>
   <tr><td><b>I · Interval</b></td><td class="n">${fP(A.paces.I)}</td><td>vVO2max, ≈ allure 3 000–5 000 m</td><td>Fractions de 3 à 5 min, récup. égale ou un peu plus courte. Max 8 % du volume.</td></tr>
   <tr><td><b>R · Repetition</b></td><td class="n">${fP(A.paces.R)}</td><td>Allure 1 500 m – mile</td><td>200–400 m, récupération complète. Vitesse et économie.</td></tr>
  </tbody></table></div></div>`;
  const zh=[...document.querySelectorAll('#reference .tabhead')].find(t=>/Tes 5 zones/.test(t.textContent));if(zh)zh.insertAdjacentHTML('afterend',`<div class="g12">${zoneStairs(A)}</div>`);
}

export function renderDetails(A){renderForme0(A);const th=document.querySelector('#details .tabhead');if(th)th.insertAdjacentHTML('afterend',statusCard(A)+(A.wellness?`<div class="g12">${watchCard(A)}</div>`:'')+bodyBlock(A)+glance(A)+`<div class="g12">${vmaCard(A)}</div>`);bindBody()}
export function renderForme0(A){
  const t=A.tsb,acwr=A.acwr,mono=A.monotony;
  const tsbState=t>15?['info','Très frais, désentraînement possible']:t>=5?['ok','Frais, prêt à courir vite']:t>=-10?['ok','Équilibré']:t>=-30?['warn','Fatigue productive']:['bad','Fatigue élevée'];
  const acState=acwr==null?['info','—']:acwr<0.8?['info','Charge en baisse']:acwr<=1.3?['ok','Zone de progression sûre']:acwr<=1.5?['warn','Hausse rapide']:['bad','Pic de charge'];
  const monoState=mono==null?['info','—']:mono<1.5?['ok','Variée']:mono<2?['warn','Peu variée']:['bad','Monotone'];
  const ctlRatio=A.ctlPeak?A.ctl/A.ctlPeak:null;
  const easy4=A.z4w?A.z4w[0]+A.z4w[1]:null,easy12=A.z12w?A.z12w[0]+A.z12w[1]:null;
  const vr=A.vdotRun;const perf=vr&&vr.perf?`${vr.perf.whole?'sortie entière':'meilleur '+(vr.perf.d>=1000?nf1.format(vr.perf.d/1000).replace(',0','')+' km':vr.perf.d+' m')} en ${fT(vr.perf.t)} le ${dFmt(vr.date)}`:'';
  const efD=A.efNow&&A.efYr?(A.efNow/A.efYr-1):null;
  $('#details').innerHTML=`
  <div class="tabhead"><span class="eyebrow">Forme · au ${dFmt(A.today)}</span><h2>Forme actuelle</h2>
  <p class="lede">Chaque indicateur est calculé sur tes données les plus récentes. Sous chaque chiffre : ce qu’il mesure, comment il est calculé et comment le lire.</p></div>
  <div class="g12">
   ${kpi({plain:`Calculé à partir de tes meilleures sorties, ton niveau équivaut à <b>${fT(A.eq[5000])}</b> au 5 km, <b>${fT(A.eq[10000])}</b> au 10 km et <b>${fT(A.eq[21097.5])}</b> au semi, sur parcours plat : des temps théoriques, pas des chronos.`,k:'Indice de niveau (VDOT)',v:nf1.format(A.vdot),d:A.vdotWindow?`Meilleure perf. des ${A.vdotWindow} derniers jours : ${esc(perf)}`:'Aucune perf. récente : dernière valeur connue',state:'info',stateTxt:`Semi équivalent ${fT(A.eq[21097.5])}`,
     exp:`Ta VO2max « effective » selon Daniels : la consommation d’oxygène qui explique ta meilleure performance récente, économie de course comprise. Calculé avec les équations de Daniels et Gilbert ${cite('daniels')} sur tes meilleurs segments de 5 km au marathon mesurés dans les fichiers .fit, et tes sorties entières de 5 km et plus (les segments plus courts sont trop sensibles aux erreurs GPS). C’est le chiffre qui fixe tes allures et tes équivalences.`})}
   ${kpi({plain:A.cs&&!A.csLow?`L’allure la plus rapide que tu tiens 30 à 40 min sans exploser : <b>${fP(1000/A.cs)}/km</b>.`:'Pas fiable pour l’instant : tes efforts courts récents n’étaient pas à fond.',k:'Vitesse critique',v:A.cs?fP(1000/A.cs):'—',unit:A.cs?'/km':'',d:A.cs?`D′ ${nf0.format(A.dprime)} m · ${A.csPts.length} efforts de 2 à 20 min sur 120 j`:'Pas assez d’efforts de 2 à 20 min récents',state:A.cs&&!A.csLow?'info':'warn',stateTxt:!A.cs?'Fais un test 3 min + 12 min':A.csLow?'Sous-estimée : efforts récents non maximaux':`≈ ${nf1.format(A.cs*3.6)} km/h`,
     exp:`La vitesse la plus élevée tenable en équilibre métabolique : frontière entre domaine lourd et sévère, proche du second seuil. Calculée par régression distance = CS × temps + D′ sur tes meilleurs 1 500, 3 000 et 5 000 m récents (segments incohérents avec ton VDOT, typiques du GPS sur piste, écartés) ${cite('jones2017')}. D′ est la réserve de distance que tu peux courir au-dessus de CS avant épuisement. Le calcul n’est juste qu’avec des efforts maximaux : ${A.csLow?`ici, la valeur est plus lente que ton allure seuil Daniels (${fP(A.paces.T)}/km), signe que tes 1 500–5 000 m récents étaient des fractions d’entraînement. Pour la mesurer, fais un test de 3 min puis 12 min à fond, 30 min de récupération entre les deux.`:'tes efforts récents semblent cohérents avec ton VDOT.'}`})}
   ${kpi({id:'d-forme',plain:`Ta condition construite sur 6 semaines. ${ctlRatio>=0.9?'Tu es proche de ton meilleur niveau de l’année.':ctlRatio>=0.75?'Un peu sous ton meilleur niveau de l’année.':'Nettement sous ton meilleur niveau de l’année.'}`,k:'Forme de fond (CTL)',v:nf0.format(A.ctl),d:`Pic sur 12 mois : ${nf0.format(A.ctlPeak)} le ${dFmt(A.ctlPeakT)}`,state:status(ctlRatio,0.9,0.75),stateTxt:`${pc(ctlRatio)} de ton pic`,
     exp:`Moyenne exponentielle sur 42 jours de ta charge quotidienne (TRIMP de Banister : durée × FC de réserve pondérée) ${cite('banister1991','morton1990','coggan')}. Elle représente ta condition construite : plus elle est haute, plus tu peux encaisser et performer, à condition d’être frais.`})}
   ${kpi({plain:A.atl>A.ctl*1.3?'Ta dernière semaine a été chargée : prévois de la récupération.':'La fatigue de ta dernière semaine. Rien d’inquiétant.',k:'Fatigue (ATL)',v:nf0.format(A.atl),d:`Charge des 7 derniers jours`,state:A.atl>A.ctl*1.3?'warn':'ok',stateTxt:A.atl>A.ctl*1.3?'Bloc chargé':'Sous contrôle',
     exp:`Même calcul sur 7 jours : la fatigue récente. Elle monte et redescend vite. Un écart fort avec la forme de fond indique un bloc dur, normal en préparation, à suivre de récupération ${cite('banister1991','coggan')}.`})}
   ${kpi({id:'d-fraicheur',plain:t>15?'Très reposé, peut-être trop si ça dure.':t>=5?'Tu es frais : bon moment pour une course ou un test.':t>=-10?'Équilibre entre fatigue et forme.':t>=-30?'Tu es fatigué, mais c’est cette fatigue qui fait progresser.':'Fatigue élevée : lève le pied quelques jours.',k:'Fraîcheur (TSB)',v:(t>=0?'+':'')+nf0.format(t),state:tsbState[0],stateTxt:tsbState[1],
     exp:`Forme de fond − fatigue, la veille. Négatif : tu accumules (−10 à −30 = zone d’entraînement productive). Positif : tu es reposé. Pour une course, viser +5 à +15 après un affûtage de ~2 semaines où le volume baisse de 41 à 60 % ${cite('bosquet2007')}.`})}
   ${kpi({id:'d-charge',plain:acwr==null?'':acwr<0.8?'Tu cours moins que d’habitude cette semaine.':acwr<=1.3?'Ta semaine ressemble à tes habitudes.':acwr<=1.5?'Tu as augmenté vite cette semaine.':'Grosse hausse cette semaine : prudence.',k:'Hausse de charge (7 j / 28 j)',v:acwr?nf1.format(acwr):'—',d:'Charge 7 j ÷ moyenne hebdo sur 28 j',state:acState[0],stateTxt:acState[1],
     exp:`Compare la charge de la semaine à celle du mois. Entre 0,8 et 1,3 : progression sûre ; au-delà de 1,5 : hausse brutale associée à plus de blessures ${cite('gabbett2016')}. Indicateur discuté ${cite('impellizzeri2020')} : la plus grande étude à ce jour (5 200 coureurs) ne trouve pas de lien clair avec les blessures, contrairement aux pics de séance (onglet 6) ${cite('frandsen2025')}. À lire comme un simple signal.`})}
   ${kpi({plain:mono==null?'':mono<1.5?'Tu alternes bien jours durs, faciles et repos.':mono<2?'Tes journées se ressemblent un peu trop.':'Tes journées se ressemblent trop : alterne davantage.',k:'Monotonie',v:mono?nf1.format(mono):'—',d:A.strain?`Contrainte hebdo : ${nf0.format(A.strain)}`:'',state:monoState[0],stateTxt:monoState[1],
     exp:`Moyenne ÷ écart-type de la charge quotidienne des 7 derniers jours. Au-dessus de 2, les semaines sont trop uniformes (pas assez de jours faciles ou de repos), ce que Foster a associé aux maladies et au surmenage ${cite('foster1998')}.`})}
   ${kpi({plain:easy12==null?'Pas de cardio : impossible à mesurer.':easy12>=0.75?`${pc(easy12)} de ton temps est vraiment facile : c’est ce que font les meilleurs.`:`Seulement ${pc(easy12)} de ton temps est vraiment facile : tes footings sont trop rapides.`,k:'Temps vraiment facile',v:pc(easy12),d:`4 dernières semaines : ${pc(easy4)} · Z3 ${pc(A.z12w?A.z12w[2]:null)} · Z4–5 ${pc(A.z12w?A.z12w[3]+A.z12w[4]:null)}`,state:status(easy12,0.75,0.65),stateTxt:'Cible ≥ 75–80 %',
     exp:`Part du temps passé en Z1–Z2 sur 12 semaines, seconde par seconde. Les meilleurs fondeurs passent l’essentiel de leur volume sous le premier seuil, en distribution pyramidale ou polarisée ${cite('seiler2010','casado2022','haugen2022')}.`})}
   ${kpi({plain:`Tu cours <b>${nf0.format(A.km4w)} km par semaine</b> en moyenne depuis un mois.`,k:'Volume',v:nf0.format(A.km4w),unit:'km/sem',d:`Moy. 4 sem. · 12 sem. : ${nf0.format(A.km12w)} km · max 12 mois : ${nf0.format(A.wkMax12m)} km`,state:status(A.km4w/(A.wkAvgBest8||1),0.85,0.65),stateTxt:`${pc(A.km4w/(A.wkAvgBest8||1))} de ton meilleur bloc de 8 sem.`,
     exp:`Kilomètres moyens par semaine. Le volume en endurance est l’un des facteurs les plus liés à la performance chez les fondeurs entraînés ${cite('casado2022','haugen2022')} et, pour le marathon, chez les amateurs ${cite('vickers2016')}.`})}
   ${kpi({plain:efD==null?'Pas assez de données.':efD>0.01?'À effort cardiaque égal, tu cours plus vite qu’il y a un an.':efD>-0.02?'À effort cardiaque égal, tu cours aussi vite qu’il y a un an.':'À effort cardiaque égal, tu cours un peu moins vite qu’il y a un an.',k:'Efficacité aérobie',v:A.efNow?nf1.format(A.efNow):'—',unit:'m/min/bpm',d:efD!=null?`${efD>=0?'+':''}${nf1.format(efD*100)} % vs il y a un an`:'',state:efD==null?'info':efD>0.01?'ok':efD>-0.02?'warn':'bad',stateTxt:efD==null?'Données insuffisantes':efD>0.01?'En progrès':efD>-0.02?'Stable':'En recul',
     exp:`Vitesse ÷ FC moyenne sur tes sorties faciles plates (FC moyenne sous VT1), médiane sur 8 semaines. Plus elle monte, plus tu cours vite pour le même effort cardiaque. Indicateur de terrain ${cite('coggan')}, sensible à la chaleur : compare des saisons équivalentes.`})}
   ${kpi({plain:`Ta plus longue sortie des 8 dernières semaines.`,k:'Sortie longue',v:nf1.format(A.long8w),unit:'km',d:`Plus longue sur 8 sem. · ${A.long25_12w} sortie(s) ≥ 25 km sur 12 sem.`,state:A.long8w>=28?'ok':A.long8w>=20?'warn':'bad',stateTxt:A.long8w>=28?'Prêt pour un bloc marathon':'Endurance spécifique à construire',
     exp:`Les marathoniens de haut niveau font une sortie longue hebdomadaire, souvent de 25 à 40 km ${cite('haugen2022')}. C’est le principal déterminant de l’écart entre ton potentiel VDOT et ton marathon réel.`})}
  </div>
`;
}

export function renderEvolution(A){
  const first=A.years[0],last=A.years[A.years.length-1];
  const vdFirst=A.env[0]?.v,vdNow=A.vdot;
  const slope=A.slope||0;
  const dir=slope>0.08?'en nette progression':slope>0.02?'en progression régulière':slope>-0.02?'en plateau':'en recul';
  const kmGrow=A.km12mPrev?A.km12m/A.km12mPrev-1:null;
  const p=A.p;
  const bfState=A.bf<A.bfFloor+1?['bad','Trop bas : risque santé']:A.bf<=A.bfTarget[1]?['ok','Dans la fourchette']:A.bf<=A.bfTarget[1]+4?['warn','Légèrement au-dessus']:['warn','Au-dessus de la fourchette'];
  const wDelta=[p.weight-A.wIdeal[1],p.weight-A.wIdeal[0]];
  $('#evolution').innerHTML=`
  <div class="tabhead"><span class="eyebrow">Couloir 2</span><h2>Évolution &amp; profil</h2>
  <p class="lede">De ${first.y} à aujourd’hui : ${nf0.format(d3.sum(A.years,y=>y.km))} km en ${nf0.format(A.runs.length)} sorties. Ton VDOT est passé de ${nf1.format(vdFirst)} à ${nf1.format(vdNow)}. Sur les 18 derniers mois, la tendance est ${dir} (${slope>=0?'+':''}${nf1.format(slope*12)} point de VDOT par an).</p></div>
  <div class="g12">
   <div class="card s8"><h3>VDOT, du premier jour à aujourd’hui</h3><p class="cap">Meilleure performance par mois (points), enveloppe sur 3 mois (ligne) et tendance sur 18 mois prolongée de 12 mois (pointillés) ${cite('daniels')}.</p><div class="legend"><span style="--c:${css('--tartan')}">Enveloppe VDOT</span><span style="--c:${css('--ink-2')}">Tendance</span></div><div class="chart" id="chEnv"></div></div>
   <div class="card s4"><h3>Où tu vas</h3>
     <div class="kpi"><span class="k">Tendance actuelle</span><span class="v">${slope>=0?'+':''}${nf1.format(slope*12)}<small>VDOT / an</small></span></div>
     <div class="kpi"><span class="k">Si la tendance se maintient · dans 12 mois</span><span class="v">${nf1.format(vdNow+A.slopeUsed*12)}</span><span class="d muted">Semi ${fT(timeFor(vdNow+A.slopeUsed*12,21097.5))} · 10 km ${fT(timeFor(vdNow+A.slopeUsed*12,10000))}</span></div>
     <div class="kpi"><span class="k">Volume 12 mois</span><span class="v">${nf0.format(A.km12m)}<small>km</small></span><span class="d muted">${kmGrow!=null?`${kmGrow>=0?'+':''}${nf0.format(kmGrow*100)} % vs 12 mois d’avant`:''}</span></div>
     <p class="note">Une progression ralentit avec le niveau : les gains des premières années ne se répètent pas. Les leviers de l’onglet 3 servent à garder la pente.</p>
   </div>
   <div class="card s12 low"><h3>Année par année</h3><div class="tw"><table><thead><tr><th>Année</th><th class="n">Sorties</th><th class="n">km</th><th class="n">km/sem</th><th class="n">Heures</th><th class="n">Plus longue</th><th class="n">VDOT max</th><th class="n">5 km</th><th class="n">10 km</th><th class="n">Semi</th><th class="n">Marathon</th></tr></thead><tbody>
   ${A.years.map(y=>{const rec=L=>{const x=A.records.find(r=>r.y===y.y&&r.L===L);return x?fT(x.t):'—'};const wks=y.y===new Date(A.today).getUTCFullYear()?((A.today-Date.UTC(y.y,0,1))/DAY/7):52.14;return`<tr><td class="m">${y.y}</td><td class="n">${y.n}</td><td class="n">${nf0.format(y.km)}</td><td class="n">${nf1.format(y.km/wks)}</td><td class="n">${nf0.format(y.h)}</td><td class="n">${nf1.format(y.long)}</td><td class="n">${y.vd?nf1.format(y.vd):'—'}</td><td class="n">${rec(5000)}</td><td class="n">${rec(10000)}</td><td class="n">${rec(21097.5)}</td><td class="n">${rec(42195)}</td></tr>`}).join('')}
   </tbody></table></div><p class="cap">Temps : meilleur segment mesuré dans les fichiers .fit (période d’analyse détaillée) ou sortie entière de la bonne distance (±3 %). Avant la période détaillée, seules les sorties entières comptent.</p></div>
  </div>

  <div class="low"><div class="tabhead"><span class="eyebrow">Profil du coureur</span><h2>Composition corporelle</h2>
  <p class="lede">Il n’existe pas de composition idéale unique ${cite('thomas2016')}. La fourchette ci-dessous combine les valeurs observées chez les fondeurs de haut niveau ${cite('costill1970','mooses2017')} et les seuils de santé ${cite('acsm','mountjoy2023')}.</p></div>
  <div class="g12">
   ${kpi({plain:'Repère grossier de corpulence : il ne distingue pas muscle et graisse.',k:'IMC',v:nf1.format(A.bmi),d:`${p.height} cm · ${nf1.format(p.weight)} kg`,exp:`Poids ÷ taille². Mesure grossière : ne distingue pas muscle et graisse.`})}
   ${kpi({plain:`Environ <b>${nf1.format(A.fm)} kg</b> de ton poids est de la graisse.`,k:'Masse grasse',v:nf1.format(A.bf),unit:'%',d:A.bfSrc==='saisie'?'Valeur saisie':`Estimée (Deurenberg) : saisis une mesure si tu en as une`,state:bfState[0],stateTxt:bfState[1],exp:`${A.bfSrc==='estimée'?`Formule IMC + âge + sexe ${cite('deurenberg1991')}, qui surestime la masse grasse chez un coureur maigre et musclé. Une mesure DEXA, plis cutanés ou impédancemètre de qualité sera plus juste.`:'Mesure fournie.'} Repère élite : ~7,5 % chez les marathoniens hommes, < 10–15 % chez les femmes ${cite('costill1970')}.`})}
   ${kpi({plain:`Muscles, os, eau et organes : <b>${nf1.format(A.ffm)} kg</b>.`,k:'Masse maigre',v:nf1.format(A.ffm),unit:'kg',d:`Masse grasse : ${nf1.format(A.fm)} kg`,exp:`Tout ce qui n’est pas de la graisse : muscles, os, eau, organes. La masse musculaire seule ne s’estime pas sans DEXA ou impédancemètre. La musculation la préserve pendant une perte de poids ${cite('blagrove2018','garthe2011')}.`})}
   <div class="card s12"><h3>Poids de course proposé</h3>
     <div class="kpi"><span class="v">${nf1.format(A.wIdeal[0])}–${nf1.format(A.wIdeal[1])}<small>kg</small></span><span class="d muted">À masse maigre constante (${nf1.format(A.ffm)} kg), avec ${A.bfTarget[0]}–${A.bfTarget[1]} % de masse grasse</span></div>
     <div class="zonebar" aria-hidden="true"><i style="width:${A.bfTarget[0]/30*100}%;background:var(--line-2)"></i><i style="width:${(A.bfTarget[1]-A.bfTarget[0])/30*100}%;background:var(--grass)"></i><i style="width:${Math.max(0,(30-A.bfTarget[1]))/30*100}%;background:var(--line)"></i></div>
     <p class="small muted">Échelle 0–30 % de masse grasse. En vert, la fourchette visée. Plancher de santé : ${A.bfFloor} % ${cite('acsm')}.</p>
     <p>${p.weight<=A.wIdeal[1]+0.3&&p.weight>=A.wIdeal[0]-0.3?'Ton poids actuel est dans la fourchette : aucune perte à chercher.':p.weight>A.wIdeal[1]?`Tu es ${nf1.format(p.weight-A.wIdeal[1])} à ${nf1.format(p.weight-A.wIdeal[0])} kg au-dessus. Si tu choisis de perdre, vise au plus ~0,7 % du poids par semaine (≈ ${nf1.format(p.weight*0.007)} kg), hors période de compétition, avec un apport protéique suffisant et la musculation maintenue ${cite('garthe2011','thomas2016')}.`:`Tu es sous la fourchette. Ne cherche pas à perdre davantage : une disponibilité énergétique trop basse dégrade la santé osseuse, hormonale et la performance ${cite('mountjoy2023','mooses2017')}.`}</p>
     <p class="note">${A.bfSrc==='estimée'?'Cette fourchette dépend de l’estimation de masse grasse. Avec une mesure réelle, elle sera plus fiable. ':''}Toute perte de poids pendant un gros bloc d’entraînement augmente le risque de déficit énergétique (RED-S) ${cite('mountjoy2023')}. Parles-en à un médecin du sport ou un diététicien si tu veux t’y engager.</p></div>
  </div></div>`;
}

export function renderProgresser(A){
  const L=[];const z=A.z12w;const easy=z?z[0]+z[1]:null;
  if(easy!=null&&easy<0.75)L.push({s:100-easy*100,t:'Remettre du facile : sortir de la zone grise',f:`Sur 12 semaines, ${pc(easy)} de ton temps est sous VT1 et ${pc(z[2])} en Z3${A.z12wPrev?` (contre ${pc(A.z12wPrev[0]+A.z12wPrev[1])} sous VT1 l’an dernier à la même période)`:''}. Tes footings sont trop rapides pour récupérer et pas assez rapides pour te faire progresser.`,
    a:[`Plafonne footings et sorties longues à ${A.zoneBpm[1]} bpm (VT1), même si l’allure tombe à ${fP(A.paces.E[0])}–${fP(A.paces.E[1])}/km.`,'Garde 2 séances de qualité par semaine (3 au maximum), tout le reste en Z1–Z2.','Cible : 75–80 % du temps sous VT1, comme les coureurs de haut niveau.'],r:['seiler2010','stoggl2014','munoz2014','casado2022','haugen2022']});
  else if(easy!=null)L.push({s:20,t:'Garder la répartition des intensités',f:`${pc(easy)} de ton temps sous VT1 sur 12 semaines : conforme à ce que font les meilleurs.`,a:['Ne pas laisser dériver les footings vers la Z3 quand la forme revient.'],r:['seiler2010','haugen2022']});
  const thrSh=z?z[3]:0;
  if(z&&thrSh<0.05)L.push({s:60,t:'Structurer le travail au seuil',f:`Seulement ${pc(thrSh)} du temps en Z4 (seuil). Les meilleurs fondeurs placent l’essentiel de leur intensité autour du seuil, en fractions contrôlées.`,
    a:[`1 à 2 séances au seuil par semaine : 5–6 × 6 min ou 10 × 1 000 m à ${fP(thr(A))}/km, récup. 1 min.`,`Rester dans ${A.zoneBpm[2]}–${A.zoneBpm[3]} bpm : si la FC dépasse, ralentir.`,'Le modèle norvégien double ces séances (matin + soir) le même jour, uniquement avec un gros volume facile autour.'],r:['haugen2022','casado2022','jones2017']});
  const volR=A.km4w/(A.wkAvgBest8||1);
  if(volR<0.85)L.push({s:70+(0.85-volR)*100,t:'Reconstruire le volume',f:`Moyenne de ${nf0.format(A.km4w)} km/sem sur 4 semaines, soit ${pc(volR)} de ton meilleur bloc de 8 semaines (${nf0.format(A.wkAvgBest8)} km/sem). Ta forme de fond est à ${pc(A.ctl/A.ctlPeak)} de ton pic de l’année.`,
    a:['Remonter progressivement, au maximum +10 % de volume par semaine, en facile.','Une semaine allégée (−30 %) toutes les 3 à 4 semaines.',`Garder le ratio aigu/chronique entre 0,8 et 1,3 (aujourd’hui : ${A.acwr?nf1.format(A.acwr):'—'}).`],r:['casado2022','haugen2022','gabbett2016']});
  if(A.acwr&&A.acwr>1.5)L.unshift({s:200,t:'Ralentir la hausse de charge',f:`Ratio aigu/chronique à ${nf1.format(A.acwr)} : la charge de la semaine est bien au-dessus de ton habitude.`,a:['Alléger les 7 prochains jours (volume et intensité).','Surveiller douleurs, sommeil et FC de repos.'],r:['gabbett2016','impellizzeri2020']});
  if(A.monotony&&A.monotony>2)L.push({s:55,t:'Varier les journées',f:`Monotonie de ${nf1.format(A.monotony)} sur 7 jours : tes journées se ressemblent trop.`,a:['Alterner vraiment jours durs et jours faciles (ou repos).','Un jour de repos complet ou de footing très court par semaine.'],r:['foster1998']});
  const md=A.marDef;
  if(A.long8w<28||(md!=null&&md>1))L.push({s:md!=null?50+md*8:45,t:'Développer l’endurance spécifique marathon',f:`${md!=null?`Ton marathon (${fT(A.marRef.mov)}) vaut ${nf1.format(md)} point de VDOT de moins que tes courses plus courtes à la même période : il te manque de l’endurance spécifique, pas de la vitesse. `:''}Plus longue sortie sur 8 semaines : ${nf1.format(A.long8w)} km.`,
    a:['Dans les 10–12 semaines avant un marathon : une sortie longue de 28 à 35 km chaque semaine ou toutes les deux semaines.',`Y placer des blocs à allure marathon (${fP(A.paces.M)}/km) en fin de sortie : 2 × 20 min puis 3 × 5 km.`,'Pratiquer le ravitaillement en course pendant ces sorties.'],r:['haugen2022','vickers2016','daniels']});
  L.push({s:40,t:'Ajouter de la musculation et de la pliométrie',f:'Levier prouvé sur l’économie de course, qui ne demande pas plus de kilomètres.',a:['2 séances de 30–40 min par semaine : squat, soulevé de terre roumain, fentes, mollets, en charges lourdes (3–6 répétitions).','Pliométrie légère : sauts, bondissements, 5–10 min après un échauffement.','Placer ces séances les jours durs, pour garder les jours faciles faciles.'],r:['blagrove2018']});
  if(A.efNow&&A.efYr&&A.efNow<A.efYr*1.01)L.push({s:35,t:'Relancer l’efficacité aérobie',f:`Ton rapport vitesse/FC en facile n’a pas progressé sur un an (${nf1.format(A.efNow)} contre ${nf1.format(A.efYr)}).`,a:['C’est surtout la conséquence du point 1 : plus de vrai facile, plus de volume en Z2.','Lignes droites 6–8 × 20 s après 2 footings par semaine pour l’économie.'],r:['seiler2010','blagrove2018','coggan']});
  if(A.bf>A.bfTarget[1]+1)L.push({s:30,t:'Ajuster progressivement la composition corporelle',f:`Masse grasse ${A.bfSrc} à ${nf1.format(A.bf)} %, au-dessus de la fourchette ${A.bfTarget[0]}–${A.bfTarget[1]} %.`,a:['Perte lente (≤ 0,7 %/sem), hors période de compétition.','Protéines et énergie suffisantes, musculation maintenue.'],r:['garthe2011','thomas2016','mountjoy2023']});
  L.push({s:25,t:'Bien affûter et bien chausser le jour J',f:'Deux gains gratuits le jour de course.',a:['Affûtage de ~2 semaines : volume −41 à −60 %, intensité et nombre de séances maintenus.','Chaussures à plaque carbone et mousse PEBA en course : ~4 % de coût énergétique en moins en moyenne.'],r:['bosquet2007','hoogkamer2018']});
  const LB=A.lab;
  const risky=LB.spikeCats.slice(1).reduce((a,c)=>a+c.n,0);
  if(risky>=6)L.push({s:65+Math.min(30,risky),t:'Supprimer les pics de séance',f:`Sur 12 mois, ${risky} sorties ont dépassé de plus de 10 % ta plus longue sortie des 30 jours précédents. C’est le facteur de blessure le mieux démontré à ce jour chez le coureur.`,a:[`Prochaine sortie : au plus ${nf1.format(LB.nextMax)} km (plus longue des 30 derniers jours : ${nf1.format(LB.longest30)} km, +10 %).`,'Allonger la sortie longue par paliers de 1 à 2 km.','Après une coupure, repartir de la plus longue sortie des 30 derniers jours, pas de ton record.'],r:['frandsen2025']});
  if(LB.decNow!=null&&LB.decNow>0.05)L.push({s:58,t:'Améliorer ta durabilité',f:`Sur tes sorties longues régulières, ton rapport vitesse/FC se dégrade de ${nf1.format(LB.decNow*100)} % entre la première et la seconde moitié. Au-delà de ~5 %, la base aérobie limite encore la fin de course.`,a:['Sorties longues plus fréquentes, en Z2 stricte.','Prendre des glucides pendant les sorties de plus de 90 min (60 g/h).','Suivre ce chiffre sortie après sortie dans l’onglet 6.'],r:['maunder2021','hunter2025','friel','jeukendrup2014']});
  if(LB.tsbBest)L.push({s:32,t:'Reproduire ton affûtage gagnant',f:`Tes meilleures performances arrivent avec une fraîcheur médiane de ${(LB.tsbBest[1]>=0?'+':'')+nf0.format(LB.tsbBest[1])}${LB.taperBest!=null?` et un volume réduit de ${nf0.format(-LB.taperBest*100)} % sur les 14 jours précédents`:''}.`,a:['Viser cette fraîcheur la veille de tes objectifs (onglet 1, indicateur Fraîcheur).','Garder l’intensité pendant l’affûtage, réduire le volume.'],r:['mujika2003','bosquet2007']});
  L.sort((a,b)=>b.s-a.s);A._levers=L;
  $('#progresser').innerHTML=`
  <div class="tabhead"><span class="eyebrow">Couloir 3</span><h2>Comment progresser</h2>
  <p class="lede">Classés par effet attendu sur tes performances, à partir de tes chiffres. Chaque recommandation renvoie aux études qui la fondent.</p></div>
  <div style="display:flex;flex-direction:column;gap:12px">${L.map((l,i)=>`<article class="lever"><span class="rank ${i<2?'p1':''}">${i+1}</span><div class="bd"><h3>${l.t}</h3><p class="why">${l.f}</p><ul>${l.a.map(x=>`<li>${x}</li>`).join('')}</ul><span class="small muted">Sources ${cite(...l.r)}</span></div></article>`).join('')}</div>
  <div class="card low"><h3>Une semaine type</h3><p class="cap">Exemple qui applique les priorités ci-dessus, à adapter à ton calendrier.</p><div class="tw"><table><thead><tr><th>Jour</th><th>Séance</th><th>Zone</th></tr></thead><tbody>
   <tr><td>Lundi</td><td>Repos ou footing 30–40 min + musculation</td><td>Z1</td></tr>
   <tr><td>Mardi</td><td>Seuil : 5–6 × 6 min à ${fP(thr(A))}/km, récup. 1 min</td><td>Z4</td></tr>
   <tr><td>Mercredi</td><td>Footing 50–70 min sous ${A.zoneBpm[1]} bpm + lignes droites</td><td>Z1–Z2</td></tr>
   <tr><td>Jeudi</td><td>Seuil court ou VMA : 10 × 1 000 m à ${fP(A.paces.T)} ou 5 × 1 000 m à ${fP(A.paces.I)}/km</td><td>Z4–Z5</td></tr>
   <tr><td>Vendredi</td><td>Footing 40–60 min + musculation</td><td>Z1–Z2</td></tr>
   <tr><td>Samedi</td><td>Footing 45–60 min</td><td>Z2</td></tr>
   <tr><td>Dimanche</td><td>Sortie longue 1 h 45–2 h 30, avec blocs à ${fP(A.paces.M)}/km en prépa marathon</td><td>Z2 (+Z3)</td></tr>
  </tbody></table></div></div>`;
}

export let SCEN='Réaliste';
export function renderProjections(A){renderProjections0(A);const th=document.querySelector('#projections .tabhead');if(th){th.insertAdjacentHTML('afterend','<div class="low">'+predExplain(A)+'</div>'+(A.assessment?`<div class="g12">${assessmentCard(A)}</div>`:''));bindExplain(A)}}
export function renderProjections0(A){
  const P=A.proj;const sel=P.find(x=>x.name===SCEN);
  const desc={Prudent:'Même entraînement qu’aujourd’hui : la progression ralentit, et seule la moitié de l’écart avec ton record est comblée.',Réaliste:'Une vraie préparation : tu retrouves ton meilleur niveau récent, puis tu suis ta pente actuelle.',Ambitieux:'Toutes les priorités appliquées, aucune blessure : tu dépasses ton record.'};
  const rate=r=>`${r>=0?'+':''}${nf1.format(r*12)} VDOT/an`;
  $('#projections').innerHTML=`
  <div class="tabhead"><span class="eyebrow">Couloir 4</span><h2>Projections &amp; objectifs</h2>
  <p class="lede">Point de départ : ta forme actuelle (VDOT ${nf1.format(A.vdot)})${A.lv&&A.lv.gap>0.3?`, et ton meilleur niveau des 24 derniers mois (VDOT ${nf1.format(A.lv.vPb)}) : un niveau déjà atteint se retrouve en général en 12 à 16 semaines de préparation. Le scénario réaliste vise ce retour, le prudent la moitié du chemin, l’ambitieux un peu au-delà`:''}. Au-delà, les scénarios prolongent ta tendance des 18 derniers mois (${rate(A.slope||0)}). Les temps sont les équivalences de Daniels ${cite('daniels')}, contrôlées par la loi de Riegel ${cite('riegel1981')}.</p></div>
  <div class="seg" role="group" aria-label="Scénario">${P.map(x=>`<button type="button" id="sc-${x.name}" data-sc="${x.name}" aria-pressed="${x.name===SCEN}">${x.name}</button>`).join('')}</div>
  <p class="muted">${esc(desc[SCEN])} Rythme retenu : ${rate(sel.rate)}.</p>
  <div class="g12">
   <div class="card s7"><h3>Objectifs · scénario ${SCEN.toLowerCase()}</h3><div class="tw"><table><thead><tr><th>Horizon</th><th class="n">VDOT</th><th class="n">5 km</th><th class="n">10 km</th><th class="n">Semi</th><th class="n">Marathon</th></tr></thead><tbody>
    ${sel.h.map(h=>`<tr><td>${h.m===0?'Aujourd’hui':(d=>`${MONL[LANG][d.getUTCMonth()]} ${d.getUTCFullYear()}`)(new Date(Date.UTC(new Date(A.today).getUTCFullYear(),new Date(A.today).getUTCMonth()+h.m,1)))}</td><td class="n">${nf1.format(h.v)}</td><td class="n">${fT(h.t5)}</td><td class="n">${fT(h.t10)}</td><td class="n">${fT(h.semi)}</td><td class="n">${fT(h.mar)}</td></tr>`).join('')}
   </tbody></table></div>
   <p class="cap">« Aujourd’hui » = potentiel sur parcours plat, sans vent, après affûtage. ${A.marDef!=null?`Marathon calculé avec ton écart d’endurance spécifique mesuré (−${nf1.format(A.marDef)} VDOT${SCEN==='Ambitieux'?', réduit de 40 % à partir de 6 mois':''}).`:`Pas de marathon récent : l’équivalence marathon est optimiste si ton volume est modeste ${cite('vickers2016')}.`}</p></div>
   <div class="card s5"><h3>Tes records actuels</h3><div class="tw"><table><thead><tr><th>Distance</th><th class="n">Record</th><th class="n">Potentiel</th></tr></thead><tbody>
    ${[[5000,'5 km'],[10000,'10 km'],[21097.5,'Semi'],[42195,'Marathon']].map(([L,l])=>{const pb=A.pb[L];return`<tr><td>${l}</td><td class="n">${pb?fT(pb.t):'—'}</td><td class="n">${fT(A.eq[L])}</td></tr>`}).join('')}
   </tbody></table></div><p class="cap">Potentiel = équivalence de ton VDOT actuel. Un record plus lent que le potentiel indique une distance peu courue en course ou un jour défavorable.</p></div>
   <div class="card s6 low"><h3>Semi-marathon projeté</h3><div class="legend">${P.map((x,i)=>`<span style="--c:${[css('--ink-2'),css('--tartan'),css('--cobalt')][i]}">${x.name}</span>`).join('')}</div><div class="chart" id="chProjSemi"></div></div>
   <div class="card s6 low"><h3>Marathon projeté</h3><div class="legend">${P.map((x,i)=>`<span style="--c:${[css('--ink-2'),css('--tartan'),css('--cobalt')][i]}">${x.name}</span>`).join('')}</div><div class="chart" id="chProjMar"></div></div>
   <div class="card s12 low"><h3>Comparatif des trois scénarios à 12 mois</h3><div class="tw"><table><thead><tr><th>Scénario</th><th class="n">Rythme</th><th class="n">VDOT</th><th class="n">5 km</th><th class="n">10 km</th><th class="n">Semi</th><th class="n">Marathon</th></tr></thead><tbody>
    ${P.map(x=>{const h=x.h[3];return`<tr><td><b>${x.name}</b></td><td class="n">${rate(x.rate)}</td><td class="n">${nf1.format(h.v)}</td><td class="n">${fT(h.t5)}</td><td class="n">${fT(h.t10)}</td><td class="n">${fT(h.semi)}</td><td class="n">${fT(h.mar)}</td></tr>`}).join('')}
   </tbody></table></div>
   <p class="note">Ces projections prolongent ta propre courbe : aucune étude ne fournit de modèle validé pour prédire la progression d’un individu. Le retour au record en 12 à 16 semaines est une règle de terrain, pas un résultat d’étude.  Elles supposent l’absence de blessure et des conditions de course neutres (vent, chaleur et dénivelé coûtent 1 à 3 %).</p></div>
  </div>`;
  document.querySelectorAll('#projections .seg button').forEach(b=>b.addEventListener('click',()=>{SCEN=b.dataset.sc;renderProjections(A);insertClair('projections',A);CHARTS.projections(A)}));
}

export function renderStats(A){renderStats0(A);const sth=document.querySelector('#stats .tabhead');if(sth)sth.insertAdjacentHTML('afterend',`<div class="g12">${tanksBlock(A)}</div>`);$('#stats').insertAdjacentHTML('beforeend',`<div class="g12 low" style="margin-top:16px">${shoesCard(A)}</div>`)}
export function renderStats0(A){
  const zl=['Z1','Z2','Z3','Z4','Z5'];
  $('#stats').innerHTML=`
  <div class="tabhead"><span class="eyebrow">Couloir 5</span><h2>Statistiques</h2><p class="lede">${nf0.format(A.runs.length)} sorties, dont ${nf0.format(A.streamed)} analysées seconde par seconde.</p></div>
  <div class="track-rule" aria-hidden="true"></div>
  <div class="g12">
   <div class="card s8"><h3>Forme de fond, fatigue, fraîcheur</h3><p class="cap">Modèle impulsion-réponse de Banister sur le TRIMP quotidien, 42 j / 7 j ${cite('banister1991','coggan')}. Bande verte : fraîcheur de course (+5 à +15).</p><div class="legend"><span style="--c:${css('--cobalt')}">Forme de fond</span><span style="--c:${css('--tartan')}">Fatigue</span><span style="--c:${css('--grass')}">Fraîcheur</span></div><div class="chart" id="chPmc"></div></div>
   <div class="card s4"><h3>Intensités · 12 semaines</h3><p class="cap">Temps par zone FC ${cite('seiler2010')}.</p><div class="chart" id="chDonut" style="min-height:200px"></div><div class="legend">${zl.map((z,i)=>`<span style="--c:var(--z${i+1})">${z} ${pc(A.z12w?A.z12w[i]:null)}</span>`).join('')}</div></div>
   <div class="card s12"><h3>Kilomètres par semaine · 2 dernières années</h3><p class="cap">La ligne pointillée marque ta moyenne sur 12 mois.</p><div class="chart" id="chWeeks"></div></div>
   <div class="card s12 low"><h3>Répartition des intensités, mois par mois</h3><p class="cap">Part du temps par zone (sorties avec FC). La ligne marque 80 % sous VT1.</p><div class="legend">${zl.map((z,i)=>`<span style="--c:var(--z${i+1})">${z}</span>`).join('')}</div><div class="chart" id="chZones"></div></div>
   <div class="card s6 low"><h3>Kilomètres par mois</h3><div class="chart" id="chMonths"></div></div>
   <div class="card s6"><h3>Efficacité aérobie</h3><p class="cap">Vitesse ÷ FC sur sorties faciles plates, médiane sur 3 mois. Plus haut = mieux ${cite('coggan')}.</p><div class="chart" id="chEf"></div></div>
   <div class="card s12 low"><h3>Calendrier · 52 semaines</h3><p class="cap">Une case par jour, couleur selon les kilomètres.</p><div class="chart" id="chCal" style="min-height:140px"></div></div>
   <div class="card s6 low"><h3>Allures moyennes · 12 mois</h3><p class="cap">Nombre de sorties par allure moyenne, colorées selon tes zones d’allure.</p><div class="chart" id="chHist"></div></div>
   <div class="card s6 low"><h3>Meilleurs temps</h3><div class="tw" style="max-height:300px;overflow-y:auto"><table><thead><tr><th>Distance</th><th class="n">Année</th><th class="n">Temps</th><th class="n">Allure</th><th>Date</th></tr></thead><tbody>
    ${A.records.slice().sort((a,b)=>a.L-b.L||b.y-a.y).map(r=>`<tr><td>${r.ev}</td><td class="n">${r.y}</td><td class="n">${fT(r.t)}</td><td class="n">${fP(r.t/(r.L/1000))}</td><td>${dFmt(r.date)}</td></tr>`).join('')}
   </tbody></table></div></div>
  </div>`;
}

export function renderLabo(A){
  const LB=A.lab,p=A.p;const sgn=v=>(v>=0?'+':'')+nf1.format(v);
  const expTxt=LB.exp==null?null:LB.exp>1.08?'profil vitesse':LB.exp<1.05?'profil endurant':'profil équilibré';
  const risky=LB.spikeCats.slice(1).reduce((a,c)=>a+c.n,0);
  const tick='<span style="color:var(--grass);font-weight:700">●</span>';
  const CMP=[
   ['VO2max estimée et prédiction de course','',tick,tick,tick,'',tick],
   ['Charge sur 42 j / 7 j (forme, fatigue)','','',tick,tick,'',tick],
   ['Monotonie et contrainte','','','',tick,'',tick],
   ['Seuils et zones','','',tick,'','',tick],
   ['Découplage FC / vitesse (durabilité)','','','','',tick,tick],
   ['Ajustement à la chaleur','',tick,'','','',tick],
   ['Pic de séance vs plus longue des 30 j','','','','','',tick],
   ['Fraîcheur et affûtage personnels optimaux','','','','','',tick],
   ['Exposant de fatigue personnel','','','','','',tick],
   ['Pénalité saisonnière chiffrée en %','','','','','',tick],
   ['Récupération cardiaque après efforts','','','','','',tick],
   ['Cadence vs longueur de pas selon la vitesse','','','','','',tick],
   ['Chaque calcul relié à son étude','','','','','',tick]];
  const curveRows=MMS_T.filter(T=>LB.mmsNow[T]||LB.mmsPrev[T]);
  const durLbl=T=>T<3600?`${T/60} min`:`${T/3600} h`.replace('.',',');
  const mFmtL=t=>{const d=new Date(t);return`${d.getUTCDate()} ${MON[LANG][d.getUTCMonth()]} ${String(d.getUTCFullYear()).slice(2)}`};
  const kRun=Math.round(A.eq[42195]/3600*10)/10;const w=p.weight;
  $('#labo').innerHTML=`
  <div class="tabhead"><span class="eyebrow">Couloir 6 · analyses avancées</span><h2>Labo</h2>
  <p class="lede">Ce que tes applications ne te montrent pas. Chaque analyse s’appuie sur une étude récente et se calcule seconde par seconde dans tes fichiers .fit.</p></div>
  <div class="g12">
   ${kpi({plain:`Pour limiter le risque de blessure, ne dépasse pas <b>${nf1.format(LB.nextMax)} km</b> lors de ta prochaine sortie.`,k:'Prochaine sortie, au plus',v:nf1.format(LB.nextMax),unit:'km',d:`Plus longue des 30 derniers jours : ${nf1.format(LB.longest30)} km`,state:risky>=6?'warn':'ok',stateTxt:`${risky} pics de séance en 12 mois`,exp:`Règle tirée de la plus grande étude de cohorte sur les blessures du coureur ${cite('frandsen2025')}.`,span:'s4'})}
   ${kpi({plain:LB.decNow==null?'Il faut plus de sorties longues régulières pour le mesurer.':LB.decNow<=0.05?'Tu tiens très bien la fin de tes sorties longues.':'Tu t’essouffles en fin de sortie longue : l’endurance est ton levier.',k:'Durabilité · découplage',v:LB.decNow!=null?nf1.format(LB.decNow*100):'—',unit:'%',d:LB.decPrev!=null?`Il y a un an : ${nf1.format(LB.decPrev*100)} %`:'Sorties ≥ 75 min régulières',state:LB.decNow==null?'info':LB.decNow<=0.05?'ok':'warn',stateTxt:LB.decNow==null?'Pas assez de sorties longues':LB.decNow<=0.05?'Base aérobie solide':'Fin de sortie coûteuse',exp:`Perte d’efficacité FC/vitesse entre les deux moitiés d’une sortie longue ${cite('hunter2025','friel')}.`,span:'s4'})}
   ${kpi({plain:LB.exp==null?'':LB.exp>1.08?'Tu ralentis plus que la moyenne quand la course s’allonge.':LB.exp<1.05?'Tu tiens mieux que la moyenne sur les longues distances.':'Tu ralentis comme la moyenne quand la distance augmente.',k:'Exposant de fatigue',v:LB.exp!=null?nf2.format(LB.exp):'—',d:LB.exp!=null?`Riegel moyen : 1,06 · ${LB.expPts.length} distances`:'Il faut 3 distances récentes',state:LB.exp==null?'info':'info',stateTxt:expTxt||'—',exp:`Combien tu ralentis quand la distance double. Plus il est haut, plus tu perds sur les longues distances ${cite('riegel1981')}.`,span:'s4'})}
   ${kpi({plain:LB.tsbBest?`Tes meilleures courses sont arrivées avec une fraîcheur autour de <b>${(LB.tsbBest[1]>=0?'+':'')+nf0.format(LB.tsbBest[1])}</b> la veille.`:'Pas encore assez de courses pour le savoir.',k:'Ta fraîcheur gagnante',v:LB.tsbBest?(LB.tsbBest[1]>=0?'+':'')+nf0.format(LB.tsbBest[1]):'—',d:LB.tsbBest?`Fourchette de tes meilleures perfs : ${nf0.format(LB.tsbBest[0])} à ${nf0.format(LB.tsbBest[2])}`:'Il faut au moins 6 performances de pointe',state:'info',stateTxt:LB.taperBest!=null?`Volume −${nf0.format(-LB.taperBest*100)} % sur 14 j`:'—',exp:`Calculée sur tes ${LB.races.length} meilleures performances : l’affûtage se personnalise ${cite('mujika2003','bosquet2007')}.`,span:'s4'})}
   ${kpi({plain:LB.heat!=null?`L’été, tu perds environ <b>${nf1.format(Math.abs(LB.heat*100))} %</b> de vitesse pour le même effort.`:'',k:'Pénalité estivale',v:LB.heat!=null?sgn(LB.heat*100):'—',unit:'%',d:'Efficacité juin–août vs déc.–fév.',state:LB.heat!=null&&LB.heat<-0.04?'warn':'info',stateTxt:LB.heat!=null?`≈ ${nf0.format(Math.abs(LB.heat)*A.eq[21097.5])} s sur un semi`:'—',exp:`Vitesse obtenue pour une même FC, l’été comparé à l’hiver ${cite('ely2007','racinais2015')}.`,span:'s4'})}
   ${kpi({plain:LB.cadShare!=null?`Pour accélérer, tu allonges surtout ta foulée (${nf0.format((1-LB.cadShare)*100)} %) plutôt que de tourner les jambes plus vite.`:'',k:'Gain de vitesse par la cadence',v:LB.cadShare!=null?nf0.format(LB.cadShare*100):'—',unit:'%',d:LB.mechLo?`De ${fP(1000/LB.mechLo.v)} à ${fP(1000/LB.mechHi.v)}/km : ${nf0.format(LB.mechLo.c)} → ${nf0.format(LB.mechHi.c)} pas/min`:'',state:'info',stateTxt:LB.cadShare!=null?`${nf0.format((1-LB.cadShare)*100)} % par la longueur de pas`:'—',exp:`Comment tu accélères : en tournant plus vite les jambes ou en allongeant le pas ${cite('heiderscheit2011')}.`,span:'s4'})}
  </div>

  <div class="card"><h3>Ce que les applications montrent, et ce qu’elles ne montrent pas</h3><p class="cap">D’après la documentation publique de chaque outil consultée le 26/10/2026 ${cite('tool-strava','tool-garmin','tool-coros','tool-runalyze','tool-intervals')}. Une case vide signifie : non trouvé dans cette documentation, pas forcément absent de l’outil.</p>
   <div class="tw"><table><thead><tr><th>Analyse</th><th>Strava</th><th>Garmin</th><th>COROS</th><th>Runalyze</th><th>intervals.icu</th><th>Ce carnet</th></tr></thead><tbody>${CMP.map(r=>`<tr><td>${r[0]}</td>${r.slice(1).map(c=>`<td style="text-align:center">${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>

  <div class="tabhead"><span class="eyebrow">1 · Prévention</span><h2>Pics de séance</h2>
  <p class="lede">Sur 5 200 coureurs suivis 18 mois, le risque de blessure ne dépend pas du volume hebdomadaire mais des séances plus longues que la plus longue des 30 jours précédents : +64 % de 10 à 30 % au-dessus, +52 % de 30 à 100 %, +128 % au-delà ${cite('frandsen2025')}. Ni Strava ni les montres ne surveillent ce ratio.</p></div>
  <div class="g12">
   <div class="card s8"><h3>Chaque sortie des 12 derniers mois</h3><p class="cap">Écart avec la plus longue sortie des 30 jours précédents. Lignes : +10 % et +30 %.</p><div class="chart" id="chSpike"></div></div>
   <div class="card s4"><h3>Répartition sur 12 mois</h3><div class="tw"><table><thead><tr><th>Écart</th><th class="n">Sorties</th><th class="n">Risque</th></tr></thead><tbody>${LB.spikeCats.map(c=>`<tr><td>${c.l}</td><td class="n">${c.n}</td><td class="n">${c.h?'×'+nf1.format(c.h).replace(',',',') :'réf.'}</td></tr>`).join('')}</tbody></table></div>
   <p class="small muted">Risque relatif publié par catégorie ${cite('frandsen2025')}.</p></div>
   <div class="card s6"><h3>Derniers pics sur sorties de 8 km et plus</h3><div class="tw"><table><thead><tr><th>Date</th><th class="n">km</th><th class="n">Écart</th></tr></thead><tbody>${LB.spikes.map(r=>`<tr><td>${dFmt(r.date)}</td><td class="n">${nf1.format(r.km)}</td><td class="n">+${nf0.format(r.spike*100)} %</td></tr>`).join('')||'<tr><td colspan="3">Aucun</td></tr>'}</tbody></table></div></div>
   <div class="card s6"><h3>Tes coupures de 10 jours et plus (3 ans)</h3><p class="cap">Blessure, maladie ou repos : ton export ne le dit pas. La colonne de droite indique le plus gros pic de séance des 14 jours précédents.</p><div class="tw"><table><thead><tr><th>Début</th><th class="n">Jours</th><th class="n">Pic avant</th></tr></thead><tbody>${LB.breaks.slice().reverse().map(b=>`<tr><td>${dFmt(b.start)}</td><td class="n">${b.days}</td><td class="n" style="color:${b.spike>0.3?'var(--bad)':b.spike>0.1?'var(--amber)':'inherit'}">${b.spike>0?'+'+nf0.format(b.spike*100)+' %':'—'}</td></tr>`).join('')||'<tr><td colspan="3">Aucune</td></tr>'}</tbody></table></div></div>
  </div>

<div class="low">
  <div class="tabhead"><span class="eyebrow">2 · Le 4e pilier</span><h2>Durabilité</h2>
  <p class="lede">Après VO2max, seuil et économie, la recherche considère la durabilité comme le 4e déterminant de la performance d’endurance : la capacité à ne pas se dégrader au fil d’un effort long ${cite('maunder2021','hunter2025')}. Mesure de terrain : le découplage, perte d’efficacité (vitesse ÷ FC) entre la 1re et la 2e moitié d’une sortie de 75 min et plus, hors 10 premières minutes. Repère de terrain : moins de 5 % ${cite('friel')} ; aucun seuil n’est encore validé scientifiquement ${cite('hunter2025')}.</p></div>
  <div class="card"><h3>Découplage de tes sorties longues · 18 mois</h3><p class="cap">Points pleins : sorties à allure régulière (seules interprétables). Points creux : sorties avec variations d’allure (blocs, fractions, côtes).</p><div class="chart" id="chDec"></div></div>

</div>
<div class="low">
  <div class="tabhead"><span class="eyebrow">3 · Ton moteur</span><h2>Profil vitesse-endurance</h2>
  <p class="lede">Ta meilleure vitesse moyenne tenue sur chaque durée, de 1 minute à 2 heures, comparée à la même période l’an dernier. On voit où tu as progressé (vitesse, seuil ou endurance) et où tu as perdu ${cite('jones2017')}.</p></div>
  <div class="g12">
   <div class="card s8"><h3>Courbe vitesse-durée</h3><div class="legend"><span style="--c:${css('--tartan')}">120 derniers jours</span><span style="--c:${css('--ink-2')}">Même période il y a un an</span><span style="--c:${css('--line-2')}">Meilleur absolu</span></div><div class="chart" id="chMms"></div></div>
   <div class="card s4"><h3>Détail</h3><div class="tw"><table><thead><tr><th>Durée</th><th class="n">Maintenant</th><th class="n">Il y a 1 an</th></tr></thead><tbody>${curveRows.map(T=>{const a=LB.mmsNow[T],b=LB.mmsPrev[T];const d=a&&b?a/b-1:null;return`<tr><td>${durLbl(T)}</td><td class="n">${a?fP(1000/a):'—'}</td><td class="n">${b?fP(1000/b):'—'}${d!=null?` <span style="color:${d>=0?'var(--grass)':'var(--bad)'}">${d>=0?'▲':'▼'}</span>`:''}</td></tr>`}).join('')}</tbody></table></div>
   <p class="small">${LB.exp!=null?`Ton exposant de fatigue est de <b>${nf2.format(LB.exp)}</b> (${expTxt}). ${LB.exp>1.08?'Tu perds plus que la moyenne quand la distance augmente : l’endurance (volume, sortie longue, durabilité) est ton levier.':LB.exp<1.05?'Tu tiens remarquablement sur la distance : la vitesse (VMA, seuil) est ton levier pour progresser partout.':'Ton profil est équilibré entre vitesse et endurance.'}`:''}</p></div>
  </div>

</div>
<div class="low">
  <div class="tabhead"><span class="eyebrow">4 · Jour de course</span><h2>Ton affûtage et ta gestion d’allure</h2>
  <p class="lede">La réponse à l’affûtage varie d’un athlète à l’autre ${cite('mujika2003')}. Le carnet repère tes performances de pointe (VDOT au niveau de tes 3 meilleures des ±90 jours, FC moyenne ≥ 84 % FC max) et regarde ta fraîcheur la veille. Résultat : ta zone de fraîcheur personnelle, que tu peux viser.</p></div>
  <div class="g12">
   <div class="card s6"><h3>Fraîcheur la veille vs qualité de la perf.</h3><p class="cap">Axe vertical : écart de VDOT avec tes 3 meilleures performances des ±90 jours (0 = au niveau).</p><div class="chart" id="chRace"></div></div>
   <div class="card s6"><h3>Tes performances de pointe</h3><div class="tw" style="max-height:330px;overflow-y:auto"><table><thead><tr><th>Date</th><th class="n">km</th><th class="n">VDOT</th><th class="n">Fraîch.</th><th class="n">Vol. 14 j</th></tr></thead><tbody>${LB.races.slice().reverse().map(x=>`<tr><td>${mFmtL(x.t)}</td><td class="n">${nf1.format(x.r.km)}</td><td class="n">${nf1.format(x.vd)}</td><td class="n">${(x.tsb>=0?'+':'')+nf0.format(x.tsb)}</td><td class="n">${x.taper!=null?sgn(x.taper*100).replace(/,\d$/,'')+' %':'—'}</td></tr>`).join('')}</tbody></table></div></div>
   <div class="card s12"><h3>Gestion d’allure de tes dernières performances</h3><p class="cap">Écart entre 2e et 1re moitié (négatif = finish plus rapide) et régularité des kilomètres. Sur les efforts longs, une allure régulière ou légèrement négative est la plus efficace ${cite('abbiss2008')}.</p><div class="tw"><table><thead><tr><th>Date</th><th>Sortie</th><th class="n">km</th><th class="n">2e vs 1re moitié</th><th class="n">Variabilité</th><th class="n">km le + rapide</th><th class="n">km le + lent</th></tr></thead><tbody>${LB.pacing.map(x=>`<tr><td>${mFmtL(x.t)}</td><td>${nm(x.name)}</td><td class="n">${nf1.format(x.km)}</td><td class="n" style="color:${x.diff>0.02?'var(--bad)':x.diff<-0.005?'var(--grass)':'inherit'}">${sgn(x.diff*100)} %</td><td class="n">${nf1.format(x.cv*100)} %</td><td class="n">${fP(x.fast)}</td><td class="n">${fP(x.slow)}</td></tr>`).join('')||'<tr><td colspan="7">Pas de performance avec fichier détaillé</td></tr>'}</tbody></table></div></div>
  </div>

</div>
<div class="low">
  <div class="tabhead"><span class="eyebrow">5 · Environnement</span><h2>Chaleur et saisons</h2>
  <p class="lede">Ton efficacité aérobie (vitesse ÷ FC sur sorties faciles) mois par mois, sur 3 ans. L’écart été/hiver chiffre ce que la chaleur te coûte, à prendre en compte pour fixer un objectif ${cite('ely2007')}.</p></div>
  <div class="g12">
   <div class="card s8"><h3>Efficacité par mois de l’année</h3><div class="chart" id="chHeat"></div></div>
   <div class="card s4"><h3>À retenir</h3><p>${LB.heat!=null?`L’été, tu cours <b>${nf1.format(Math.abs(LB.heat*100))} % ${LB.heat<0?'moins':'plus'} vite</b> à FC égale qu’en hiver.`:'Pas assez de données.'}</p><p class="small">Pour une course chaude : 10 à 14 jours d’acclimatation avec des séances quotidiennes d’au moins 60 min à la chaleur. La plupart des adaptations arrivent en une semaine ${cite('racinais2015')}.</p></div>
  </div>

</div>
<div class="low">
  <div class="tabhead"><span class="eyebrow">6 · Système nerveux</span><h2>Récupération cardiaque</h2>
  <p class="lede">Baisse de ta FC dans les 60 secondes qui suivent un effort au-dessus de 88 % de ta FC max, détectée automatiquement dans tes fractionnés. C’est un marqueur de l’état d’entraînement. Une hausse va généralement avec la progression, mais elle peut aussi accompagner une fatigue aiguë : à lire avec la fraîcheur et les sensations ${cite('buchheit2014')}.</p></div>
  <div class="g12">
   <div class="card s8"><h3>FC perdue en 60 s après effort · médiane mensuelle</h3><div class="chart" id="chHrr"></div></div>
   ${kpi({plain:LB.hrrNow!=null?`Après un effort dur, ton cœur redescend de <b>${nf0.format(LB.hrrNow)} battements</b> en une minute.`:'',k:'90 derniers jours',v:LB.hrrNow!=null?nf0.format(LB.hrrNow):'—',unit:'bpm',d:LB.hrrPrev!=null?`Il y a un an : ${nf0.format(LB.hrrPrev)} bpm`:'',state:LB.hrrNow!=null&&LB.hrrPrev!=null?(LB.hrrNow>=LB.hrrPrev?'ok':'warn'):'info',stateTxt:LB.hrrNow!=null&&LB.hrrPrev!=null?(LB.hrrNow>=LB.hrrPrev?'Récupère au moins aussi vite':'Récupère moins vite'):'—',exp:`Médiane de toutes les récupérations détectées ${cite('buchheit2014')}.`,span:'s4'})}
  </div>

</div>
<div class="low">
  <div class="tabhead"><span class="eyebrow">7 · Biomécanique</span><h2>Ta foulée</h2>
  <p class="lede">Cadence et longueur de pas mesurées à chaque vitesse sur 12 mois, comparées à l’année d’avant. Augmenter la cadence de 5 à 10 % à vitesse égale réduit les charges sur le genou et la hanche ${cite('heiderscheit2011')}.</p></div>
  <div class="g12">
   <div class="card s6"><h3>Cadence selon la vitesse</h3><div class="legend"><span style="--c:${css('--tartan')}">12 derniers mois</span><span style="--c:${css('--ink-2')}">12 mois d’avant</span></div><div class="chart" id="chCad"></div></div>
   <div class="card s6"><h3>Longueur de pas selon la vitesse</h3><div class="legend"><span style="--c:${css('--cobalt')}">12 derniers mois</span><span style="--c:${css('--ink-2')}">12 mois d’avant</span></div><div class="chart" id="chStep"></div></div>
   <div class="card s12"><p>${LB.cadEasy?`Cadence en footing : <b>${nf0.format(LB.cadEasy)} pas/min</b>. `:''}${LB.cadFade!=null?`Sur tes sorties de 75 min et plus, ta cadence varie de <b>${sgn(LB.cadFade*100)} %</b> entre le premier et le dernier tiers${LB.cadFade<-0.02?' : la foulée s’allonge et se fatigue en fin de sortie. Renforcement des mollets et des fessiers, et quelques lignes droites en fin de sortie longue':''}.`:''} ${LB.cadShare!=null?`Quand tu passes de l’allure footing à l’allure 10 km, ${nf0.format(LB.cadShare*100)} % du gain vient de la cadence et ${nf0.format((1-LB.cadShare)*100)} % de la longueur de pas.`:''}</p></div>
  </div>

</div>
<div class="low">
  <div class="tabhead"><span class="eyebrow">8 · Hors capteur</span><h2>Ce que tes données ne voient pas</h2>
  <p class="lede">Une partie de la performance ne passe pas par la montre. Voici ce qu’on oublie souvent, chiffré pour toi.</p></div>
  <div class="g12">
   <div class="card s4"><h3>Glucides en course</h3><p>Marathon (~${nf1.format(kRun).replace(',0','')} h) : <b>60 à 90 g/h</b>, soit environ <b>${nf0.format(60*A.eq[42195]/3600)}–${nf0.format(90*A.eq[42195]/3600)} g</b> au total, en mélange glucose + fructose au-delà de 2 h 30. Semi : jusqu’à 60 g/h. Entraîne ton intestin pendant les sorties longues ${cite('jeukendrup2014')}.</p></div>
   <div class="card s4"><h3>Charge glucidique</h3><p>36 à 48 h avant un marathon : <b>10 à 12 g/kg/jour</b>, soit <b>${nf0.format(10*w)}–${nf0.format(12*w)} g</b> de glucides par jour pour ${nf1.format(w)} kg ${cite('thomas2016')}.</p></div>
   <div class="card s4"><h3>Caféine</h3><p><b>3 à 6 mg/kg</b> environ 60 min avant, soit <b>${nf0.format(3*w)}–${nf0.format(6*w)} mg</b>. Commence bas et teste à l’entraînement, jamais pour la première fois en course ${cite('guest2021')}.</p></div>
   <div class="card s4"><h3>Variabilité cardiaque (VFC)</h3><p>Ton export n’en contient pas. Mesurée chaque matin (ceinture ou application dédiée), elle permet de placer les séances dures les jours où ton organisme est prêt, avec des gains au moins égaux au plan fixe ${cite('vesterinen2016')}.</p></div>
   <div class="card s4"><h3>Sommeil</h3><p>Le manque de sommeil dégrade la performance d’endurance et augmente l’effort perçu ${cite('fullagar2015')}. Pendant les blocs chargés, c’est le premier levier de récupération.</p></div>
   <div class="card s4"><h3>Fer et ferritine</h3><p>Les coureurs ont un risque accru de carence en fer, qui ralentit sans prévenir. Une prise de sang avec ferritine une à deux fois par an ; pas de supplément sans dosage ${cite('sim2019')}.</p></div>
   <div class="card s4"><h3>Rotation des chaussures</h3><p>Alterner au moins deux paires est associé à environ 39 % de risque de blessure en moins ${cite('malisoux2015')}. Garde la plaque carbone pour la course et les séances clés ${cite('hoogkamer2018')}.</p></div>
   <div class="card s4"><h3>Musculation</h3><p>2 séances par semaine, charges lourdes et pliométrie : l’économie de course progresse sans un kilomètre de plus ${cite('blagrove2018')}.</p></div>
   <div class="card s4"><h3>Pour aller plus loin</h3><p>Un test d’effort avec lactate en laboratoire donnerait tes seuils réels (VT1, VT2) au lieu d’estimations, et un capteur de puissance de course mesurerait l’effort en côte et au vent.</p></div>
  </div></div>`;
}
export function renderSources(){
  $('#sources').innerHTML=`<div class="tabhead"><span class="eyebrow">Couloir 10</span><h2>Sources</h2><p class="lede">Chaque méthode et chaque recommandation du rapport renvoie à l’une de ces références. Sous chaque référence : ce que le rapport en tire.</p></div>
  <div class="card"><h3>Ce que le carnet emprunte aux applis</h3><p class="cap">Veille d’octobre 2026 : le meilleur de chaque appli, recalculé ici à partir de tes données, en montrant toujours le calcul.</p><div class="tw"><table><thead><tr><th>Fonction</th><th>Inspirée de</th><th>Où</th></tr></thead><tbody>
   ${[['Statut d’entraînement (productif, maintien, surcharge…)','Garmin, Polar','Forme'],['Fraîcheur, forme de fond, fatigue','TrainingPeaks, intervals.icu, Strava','Forme, Stats'],['Forme projetée jusqu’au jour J','TrainingPeaks, intervals.icu','Plan'],['Prédictions de course et leur historique','Garmin, COROS, Runalyze','Projections'],['Correction marathon selon ton endurance spécifique','Runalyze (« marathon shape »)','Projections'],['VMA et allures en % de VMA','Campus Coach, plans FFA','Forme'],['Plan qui s’adapte (« pas en forme aujourd’hui »)','Runna','Plan'],['Séances dans ton agenda','Runna, TrainingPeaks','Plan'],['Stratégie d’allure du jour J','Garmin PacePro','Plan'],['Kilomètres par paire de chaussures','Strava, Garmin','Stats'],['Hausse de charge de la semaine','Strava (Relative Effort), Polar','Forme']].map(r=>`<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}
   </tbody></table></div><p class="small muted">Sources ${cite('tool-garmin','tool-coros','tool-runalyze','tool-intervals','tool-strava')}</p></div>
  <div class="card"><h3>Lexique</h3><dl class="gloss">${[
   ['VDOT','Ton indice de niveau. Il résume ta meilleure performance récente en un chiffre et sert à calculer tes allures et tes temps équivalents.'],
   ['VO2max','La quantité maximale d’oxygène que ton corps peut utiliser. Plus elle est haute, plus le moteur est gros.'],
   ['VT1 · premier seuil','La limite du « vraiment facile ». En dessous, tu peux parler en phrases complètes et récupérer en courant.'],
   ['VT2 · second seuil','La limite au-delà de laquelle la fatigue s’accumule très vite. Proche de ton allure sur 1 heure de course.'],
   ['Vitesse critique','L’allure la plus rapide que tu peux tenir longtemps (30 à 40 min) sans exploser.'],
   ['VMA','Ta vitesse à 100 % de VO2max, tenable 6 à 10 minutes.'],
   ['Forme de fond','Ta condition physique construite sur 6 semaines d’entraînement.'],
   ['Fatigue','La fatigue accumulée sur ta dernière semaine.'],
   ['Fraîcheur','Forme de fond moins fatigue. Positif : reposé. Négatif : en charge.'],
   ['TRIMP','Un score de charge pour chaque sortie : durée × intensité cardiaque.'],
   ['Découplage','De combien ton cœur dérive pour la même allure entre le début et la fin d’une sortie longue.'],
   ['Affûtage','Les 1 à 2 semaines avant une course où l’on réduit le volume pour arriver frais.'],
   ['Allure E, M, T, I, R','Les allures de Daniels : facile, marathon, seuil, VO2max, vitesse.'],
   ['Sortie moyenne-longue','Une sortie de 15 à 25 km en milieu de semaine, le pilier des plans axés sur les kilomètres.']
  ].map(([t,d])=>`<div><dt>${t}</dt><dd>${d}</dd></div>`).join('')}</dl></div>
  <div class="card"><ol>${SOURCES.map(s=>`<li id="src-${s.id}"><span translate="no">${esc(s.c)}</span> <a href="${s.u}" target="_blank" rel="noopener">Lien</a><span class="use">${esc(s.use)}</span></li>`).join('')}</ol></div>
  <div class="card"><h3>Ce que le rapport calcule lui-même</h3><p class="small">Le rapport applique ces méthodes à tes données. Les choix suivants sont des réglages, pas des résultats d’études : fenêtre de 90 jours pour le VDOT actuel, 120 jours pour la vitesse critique, plafonnement des sorties à 10:00/km quand la montre est restée allumée, fourchettes de masse grasse ${A_bf()}, rythmes de progression des scénarios (0,4 ×, 0,8 × et 1,25 × ta pente des 18 derniers mois, plafonnée à +3,6 VDOT par an), détection des performances de pointe (VDOT à 0,6 point de tes 3 meilleures des ±90 jours, FC moyenne ≥ 84 % FC max), sorties longues pour le découplage (≥ 75 min, variation d’allure par blocs de 5 min sous 10 %), efforts pour la récupération cardiaque (FC ≥ 88 % FC max puis vitesse divisée par plus de 1,6).</p></div>`;
}
export function A_bf(){const A=window.__A;return A?`${A.bfTarget[0]}–${A.bfTarget[1]} % (${A.p.sex==='F'?'femme':'homme'})`:''}

export function xyChart(el,{series,xfmt=d=>d,yfmt=d=>d,xlog,invertY,h=250,refsY=[],tip}){
  const {svg,tip:tp,W}=frame(el,h);const m={t:14,r:16,b:28,l:40};
  const all=series.flatMap(s=>s.pts);if(!all.length){el.innerHTML='<p class="small muted">Pas assez de données.</p>';return}
  const xs=(xlog?d3.scaleLog():d3.scaleLinear()).domain(d3.extent(all,p=>p.x));let yd=d3.extent(all.map(p=>p.y).concat(refsY.map(r=>r.v)));const pad=(yd[1]-yd[0])*0.1||1;yd=[yd[0]-pad,yd[1]+pad];
  const ys=d3.scaleLinear(invertY?[yd[1],yd[0]]:yd,[h-m.b,m.t]).nice();m.l=Math.ceil(d3.max(ys.ticks(5),t=>measure(svg,yfmt(t))))+10;xs.range([m.l,W-m.r]);
  svg.append('g').attr('transform',`translate(${m.l},0)`).call(d3.axisLeft(ys).ticks(5).tickFormat(yfmt).tickSize(-(W-m.l-m.r))).call(axisStyle).call(g=>g.select('.domain').remove());
  const xa=d3.axisBottom(xs).tickFormat(xfmt).tickSizeOuter(0);if(xlog)xa.tickValues(series[0].pts.map(p=>p.x));else xa.ticks(Math.max(3,Math.floor(W/110)));
  svg.append('g').attr('transform',`translate(0,${h-m.b})`).call(xa).call(axisStyle);
  refsY.forEach(r=>{svg.append('line').attr('x1',m.l).attr('x2',W-m.r).attr('y1',ys(r.v)).attr('y2',ys(r.v)).attr('stroke',css('--ink-2')).attr('stroke-dasharray','4 4');if(r.label)svg.append('text').attr('x',W-m.r).attr('y',ys(r.v)-5).attr('text-anchor','end').text(r.label)});
  series.forEach(s=>{const pts=s.pts.slice().sort((a,b)=>a.x-b.x);
    if(s.line!==false)svg.append('path').datum(pts).attr('fill','none').attr('stroke',s.c).attr('stroke-width',s.w||2).attr('stroke-dasharray',s.dash||null).attr('stroke-linejoin','round').attr('d',d3.line().x(p=>xs(p.x)).y(p=>ys(p.y)));
    if(s.dots)svg.selectAll(null).data(pts).join('circle').attr('cx',p=>xs(p.x)).attr('cy',p=>ys(p.y)).attr('r',s.r||3.5).attr('fill',p=>p.hollow?css('--panel'):(p.c||s.c)).attr('stroke',p=>p.c||s.c).attr('stroke-width',1.5)
      .on('pointerenter',(ev,p)=>showTip(tp,el,xs(p.x),ys(p.y),tip?tip(p,s):`${esc(xfmt(p.x))} · ${esc(yfmt(p.y))}`)).on('pointerleave',()=>tp.style('display','none'))});
}
