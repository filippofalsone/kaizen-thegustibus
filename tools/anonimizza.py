# Crea dati di prova anonimi a partire da un export: niente nomi, email o testi veri.
# Uso: python3 tools/anonimizza.py export_vero.json test/dati_prova.json
# Poi in test/supabase_finto.js la sessione deve usare l'email dell'utente di prova scelto.
import json,sys,re
d=json.load(open(sys.argv[1]))
people=d['people']
NOMI=["Anna","Bruno","Chiara","Dario","Elena","Fabio","Giulia","Luca","Marta","Nicola","Paola","Rita","Sara","Tommaso"]
mp={p['name']:NOMI[i%len(NOMI)]+(" "+str(i//len(NOMI)) if i>=len(NOMI) else "") for i,p in enumerate(people)}
em={p['email']:("utente%d@esempio.it"%(i+1)) for i,p in enumerate(people) if p.get('email')}
N=lambda x:mp.get(x,x) if isinstance(x,str) else x
E=lambda x:em.get(x,"utente@esempio.it") if x else x
for p in people:
    p['email']=E(p['email']);p['name']=N(p['name']);p['role']=p.get('role') and 'Ruolo'
for s in d['stories']:
    s['title']="Storia di prova "+s['id'];s['goal']="Perché: esempio.\nChe cosa fare: esempio.\nQuando è finito: esempio." if s.get('goal') else s.get('goal')
    s['owner']=N(s['owner']);s['members']=[N(m) for m in (s.get('members') or [])];s['updated_by']=E(s.get('updated_by'))
for i,t in enumerate(d['tasks']):
    t['descr']="Attività di prova %d"%(i+1);t['note']="Perché: esempio.\nChe cosa fare: esempio.\nQuando è finito: esempio." if t.get('note') else t.get('note')
    t['owner']=N(t['owner']);t['members']=[N(m) for m in (t.get('members') or [])];t['chi_poteva']="Collega" if t.get('chi_poteva') else t.get('chi_poteva')
    t['updated_by']=E(t.get('updated_by'));t['sigla']=""
for r in d.get('raci',[]): r['persona']=N(r['persona'])
for c in d.get('capacita',[]): c['persona']=N(c['persona'])
for r in d.get('retros',[]):
    if r.get('nome'): r['nome']="Retrospettiva"
txt=json.dumps(d,ensure_ascii=False)
# passata finale su tutti i campi: email e nomi rimasti in campi non previsti
for a,b in em.items(): txt=txt.replace(a,b)
txt=re.sub(r'[A-Za-z0-9._%+-]+@(gmail\.com|thegustibus\.it|xagile\.eu)','utente@esempio.it',txt,flags=re.I)
for a,b in sorted(mp.items(),key=lambda x:-len(x[0])): txt=re.sub(r'(?<![\w])'+re.escape(a)+r'(?![\w])',b,txt)
open(sys.argv[2],'w').write(txt)
print('dati anonimi scritti in',sys.argv[2],'- utenti:',', '.join(p['name']+' <'+p['email']+'>' for p in people))
