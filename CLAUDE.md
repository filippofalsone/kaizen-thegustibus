# Istruzioni per chi lavora su questo repository (anche Claude)

Il committente è Filippo Falsone (XAgile Srls). Si scrive in italiano, in modo semplice: chi legge non è uno sviluppatore.

## Procedura obbligatoria
- Ogni modifica va prima nell'ambiente di **prova**: ramo `prova`, database di prova `xfjwdjbfovpzmmotedoi`, zip `thegustibus-prova` da `tools/crea_zip.sh VERSIONE "beta N"`.
- Filippo prova. Solo dopo il suo via: lui fa il **backup** della produzione, poi si applica l'SQL al database di produzione `duvhbvmiimwytxtnnbnx`, poi si unisce in `main`, si crea la versione e lo zip di produzione (`tools/crea_zip.sh VERSIONE`). Lo zip lo carica lui su OVH.
- Ogni nuovo script SQL: numerato in `database/`, rieseguibile, aggiunto anche a `00_installazione_completa.sql` (prima della sezione "MATRICE RACI – REFERENTI") e a `database/LEGGIMI.txt`.
- Aggiornare `app/manuale.html` (capitolo giusto + riga nella tabella Versioni) a ogni novità.
- Prima di consegnare: `python3 test/esegui_tutte.py` deve passare; aggiungere una prova per ogni funzione nuova.

## Sicurezza
- Mai chiavi segrete Supabase, password o credenziali FTP nel repository o nell'app.
- Mai dati veri del team (backup, export, script con dati) nel repository: solo dati anonimi in `test/`.
- Le email al team sono sempre **bozze**: le invia Filippo.

## Cose da sapere sul codice
- JavaScript senza framework, diviso in `app/js/01_dati.js` … `10_avvio.js` più moduli `095_`…`099_`. Stato globale `S` (dati) e `V` (vista); `draw()` ridisegna la scheda attiva.
- Gli **id** degli elementi HTML devono essere unici in tutta l'app: le schede e il modulo (`#dlg`) convivono nella stessa pagina. Un id duplicato ha già causato un errore in produzione (v2.11 → v2.11.1).
- Le regole di accesso sono nel database (RLS): `is_member`, `is_admin`, `is_super`, `puo_vedere`, `storia_visibile`, `allegato_visibile`.
