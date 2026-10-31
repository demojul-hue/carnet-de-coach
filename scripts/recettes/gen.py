# Produit app/src/core/recettes.ts et ajoute les traductions EN/PT (i18n/*.json) depuis les sources trilingues rec_*.py.
# Usage : python3 scripts/recettes/gen.py
import sys,json,re
sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import rec_pdj, rec_repas1, rec_repas2, rec_autres
from rec_pdj import R
from rec_foods import FOODS
ROOT=__import__('os').path.abspath(__import__('os').path.join(__import__('os').path.dirname(__file__),'..','..'))
src=open(ROOT+'/app/src/core/foods.ts').read()
old_foods=set(re.findall(r"^\s+'?([a-z0-9-]+)'?: \{ name:",src,re.M))
old_rec=set(re.findall(r"\{ id: '([a-z0-9-]+)'",src))
assert not (set(FOODS)&old_foods), set(FOODS)&old_foods
ids=[x[0] for x in R]; assert len(ids)==len(set(ids)); assert not (set(ids)&old_rec), set(ids)&old_rec
allf=old_foods|set(FOODS)
for f,v in FOODS.items():
  for s in v[7]: assert s in allf,(f,s)
for x in R:
  for i,g in x[4]: assert i in allf,(x[0],i)
  assert re.fullmatch(r'[a-z0-9-]+',x[0]),x[0]
q=lambda s: "'"+s.replace("\\","\\\\").replace("'","\\'")+"'"
out=["// Aliments et recettes ajoutés (200 recettes au total avec foods.ts). Même format, mêmes règles : valeurs pour 100 g,",
"// marqueurs pour les régimes et les allergies, remplaçants. Fichier produit à partir d'une source trilingue (FR, EN, PT).",
"import type { Food, Recipe } from './foods.ts';","","export const MORE_FOODS: Record<string, Food> = {"]
for f,(fr,en,pt,C,P,F,fl,sub,pc,ml) in FOODS.items():
  o=f"  {q(f)}: {{ name: {q(fr)}, C: {C}, P: {P}, F: {F}"
  if fl: o+=", flags: ["+", ".join(q(x) for x in fl)+"]"
  if sub: o+=", sub: ["+", ".join(q(x) for x in sub)+"]"
  if pc: o+=f", piece: [{pc[0]}, {q(pc[1])}]"
  if ml: o+=", ml: true"
  out.append(o+" },")
out+=["};","","export const MORE_RECIPES: Recipe[] = ["]
for (id,nm,roles,mn,items,steps,tip) in R:
  o=f"  {{ id: {q(id)}, name: {q(nm[0])}, roles: [{', '.join(q(x) for x in roles)}], min: {mn}, items: [{', '.join(f'[{q(i)}, {g}]' for i,g in items)}],\n    steps: [{', '.join(q(s[0]) for s in steps)}]"
  if tip: o+=f", tip: {q(tip[0])}"
  out.append(o+" },")
out.append("];")
open(ROOT+'/app/src/core/recettes.ts','w').write("\n".join(out)+"\n")
# traductions
T={}
for f,v in FOODS.items(): T[v[0]]=(v[1],v[2])
for (id,nm,roles,mn,items,steps,tip) in R:
  T[nm[0]]=(nm[1],nm[2])
  for s in steps: T[s[0]]=(s[1],s[2])
  if tip: T[tip[0]]=(tip[1],tip[2])
NUM=r'[+−-]?\d+(?:[  ]\d{3})*(?:[.,:]\d+)*'
def mask(s):
  i=[0]
  def f(m): r='{%d}'%i[0];i[0]+=1;return r
  return re.sub(r'(\{\d+\})[   ]?%',r'\1 %',re.sub(NUM,f,' '.join(s.split())))
def mv(s):
  i=[0]
  def f(m): r='{%d}'%i[0];i[0]+=1;return r
  return re.sub(NUM,f,s)
bad=0
for i,l in enumerate(['en','pt']):
  p=f'{ROOT}/i18n/{l}.json';d=json.load(open(p))
  for k,v in T.items():
    mk=mask(k);tv=mv(v[i])
    if len(re.findall(r'\{\d+\}',mk))!=len(re.findall(r'\{\d+\}',tv)): print('NUM',l,k,'|',v[i]);bad+=1;continue
    d.setdefault(mk,tv)
  open(p,'w').write(json.dumps(d,ensure_ascii=False,indent=0)+'\n')
print(len(R),'recettes,',len(FOODS),'aliments,',len(T),'phrases, erreurs',bad)
