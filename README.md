# App Kaizen – The Gustibus

Web app per il miglioramento continuo (Kaizen) del team The Gustibus: storie e task (fino alla 2.26 chiamati "sotto-task"), Kaizen Plan, Stand-up per settore, Gantt, retrospettive, Matrice RACI, statistiche e analisi del flusso.
Sviluppata da XAgile Srls.

- **Produzione:** https://www.xagile.eu/thegustibus (database Supabase `duvhbvmiimwytxtnnbnx`)
- **Prova:** https://www.xagile.eu/thegustibus-prova (database Supabase `xfjwdjbfovpzmmotedoi`)

## Cartelle

| Cartella | Cosa contiene |
|---|---|
| `app/` | L'app così come va sul sito: HTML, JavaScript, font, icone, manuale (`manuale.html`). `config.js` è quello di **produzione**. |
| `database/` | Script SQL numerati, nell'ordine in cui sono stati applicati, e `00_installazione_completa.sql` per creare da zero un database identico. Vedi `database/LEGGIMI.txt`. |
| `test/` | Prove automatiche (PC e telefono) con dati **anonimi** e un Supabase finto: non toccano i database veri. |
| `tools/` | `crea_zip.sh` crea i pacchetti da caricare su OVH; `config.prova.js` è la configurazione dell'ambiente di prova; `anonimizza.py` crea dati di prova anonimi. |
| `.github/workflows/` | Le prove automatiche che GitHub esegue a ogni modifica. |

## Come lavoriamo

1. Ogni modifica nasce nel ramo **`prova`**, con una descrizione chiara in italiano.
2. GitHub esegue le prove automatiche (scheda **Actions**): ✅ verde = tutto bene, ❌ rossa = qualcosa si è rotto.
3. Si crea il pacchetto di prova (`tools/crea_zip.sh 2.30 "beta 1"`), si carica su `thegustibus-prova` e si prova sul campo. Se serve, lo script SQL va prima applicato al **database di prova**.
4. Quando la prova è approvata: **backup** della produzione dall'app (Team → Amministrazione), poi script SQL sul database di produzione, poi la modifica passa nel ramo **`main`**.
5. Si crea la versione (scheda **Releases**, es. `v2.30`) con le note e lo zip di produzione allegato (`tools/crea_zip.sh 2.30`), che si carica su `thegustibus`.

## Il codice dell'app

JavaScript senza librerie, diviso in file caricati in quest'ordine da `app/index.html`. Lo stato è in due oggetti globali: `S` (i dati) e `V` (la vista); `draw()` ridisegna la scheda attiva. Gli **id** degli elementi HTML devono essere unici in tutta l'app.

| File | Cosa fa |
|---|---|
| `01_dati.js` | Caricamento e salvataggio sul database (Supabase) |
| `02_comuni.js` | Funzioni comuni: date, filtri, schede del menu, visibilità, novità |
| `03_andamento.js` | Scheda Andamento |
| `04_kaizen.js` | Scheda Kaizen Plan |
| `05_storie.js` | Schede Storie e Gantt |
| `06_retro.js` | Retrospettive, riepilogo, esportazione, doppia conferma per togliere una data |
| `07_persone.js` | Team, accessi, backup |
| `08_moduli.js` | Moduli di task, storie, persone; chiusura veloce (minuti e migliorabile) |
| `09_relazione.js` | Relazione dello sprint (Word), incroci tra persone, capacità, Matrice RACI con ricerca e PDF |
| `095_chiusura.js` … `0992_promemoria.js` | Funzioni aggiunte nel tempo: chiusura sprint, allegati, letture, analisi del flusso, appuntamenti, controllo descrizioni, proposte di Claude IA, coinvolgimenti RACI, scelta della storia, Stand-up, "chiuso da", "→ Promemoria" |
| `10_avvio.js` | Avvio, accesso, comandi e aggiornamento in tempo reale |

## Regole di sicurezza

- **Mai** la chiave segreta (`service_role` / `sb_secret_…`) di Supabase nel repository, in `config.js` o nell'app. Le chiavi `sb_publishable_…` sono pubbliche per natura (sono già nel sito) e le protegge la sicurezza a livello di riga (RLS) del database.
- **Mai** dati veri del team nel repository: niente backup, export o script con dati. Per le prove si usano solo dati anonimi (`tools/anonimizza.py`).
- **Mai** password o credenziali FTP di OVH nel repository. Se un domani il caricamento sarà automatico, le credenziali andranno nei *Secrets* di GitHub.
- Il database di produzione si modifica solo dopo il backup.

## Prove automatiche in locale

```bash
pip install playwright
mkdir -p /tmp/www && ln -s "$(pwd)/app" /tmp/www/app
(cd /tmp/www && python3 -m http.server 8765 &)
python3 test/esegui_tutte.py
```
