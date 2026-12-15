"""Esegue tutte le prove automatiche dell'app Kaizen e termina con errore se una non passa.
Uso: python3 test/esegui_tutte.py   (con l'app servita su KAIZEN_URL, predefinito http://localhost:8765/app/)"""
import subprocess,sys,os,glob
QUI=os.path.dirname(os.path.abspath(__file__));ko=[]
for f in sorted(glob.glob(os.path.join(QUI,'prova_*.py'))):
    nome=os.path.basename(f);print('▶',nome,flush=True)
    r=subprocess.run([sys.executable,f],capture_output=True,text=True,timeout=600)
    out=r.stdout+r.stderr;righe=[l for l in out.splitlines() if 'agent-proxy' not in l]
    print('\n'.join('   '+l for l in righe[-40:]))
    err=[l for l in righe if l.strip().startswith('ERRORI') and l.strip()!='ERRORI []']
    if r.returncode!=0 or err or 'Traceback' in out: ko.append(nome)
print('\nRISULTATO:', 'tutte le prove passate ✅' if not ko else 'prove non passate ❌: '+', '.join(ko))
sys.exit(1 if ko else 0)
