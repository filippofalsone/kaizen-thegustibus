# Controllo notturno "Claude IA" – proposte di descrizione

Ogni notte un'attività pianificata di Claude esegue questi passi sul database indicato
(prova: `xfjwdjbfovpzmmotedoi`, produzione: `duvhbvmiimwytxtnnbnx`) con il connettore Supabase.
Le proposte finiscono nella tabella `proposte_ia` (script `database/23_proposte_ia.sql`):
l'app le mostra al responsabile e alle persone coinvolte, che decidono.

## 1. Candidati

```sql
with c as (
  select 'task' tipo, t.id rif, t.descr titolo, coalesce(t.note,'') testo,
         coalesce(s.title,'') storia, coalesce(s.goal,'') obiettivo, t.tipo tipo_att, t.owner
  from tasks t left join stories s on s.id = t.story
  where coalesce(t.tipo,'') <> 'Promemoria' and t.status <> 'annullata'
    and greatest(t.updated_at, t.created_at) > now() - interval '26 hours'
  union all
  select 'story', s.id, s.title, coalesce(s.goal,''), '', '', null, s.owner
  from stories s
  where s.status <> 'annullata'
    and greatest(s.updated_at, s.created_at) > now() - interval '26 hours'
)
select * from c
where not exists (select 1 from proposte_ia p where p.tipo = c.tipo and p.rif = c.rif)
order by tipo, rif;
```

## 2. Quali scartare

Si propone una descrizione **solo** se il testo non rispetta la traccia. Le regole sono le stesse
del controllo nell'app (`app/js/0985_controllo_descrizione.js`):

- vuoto, oppure meno di 60 caratteri escluse le etichette della traccia;
- manca una delle tre parti, o una parte è senza risposta (una domanda vale se è scritta con i due punti, `Perché:`, oppure con il punto di domanda, `Perché?`, anche con la risposta a capo):
  - sotto-task: **Perché** · **Che cosa fare** · **Quando è finito** (accettato anche "È finito quando");
  - storia: **Perché** · **Che cosa vogliamo ottenere** · **Che cosa sarà diverso** (accettato anche "Sarà diverso perché");
- nei sotto-task, "Che cosa fare" non inizia con un verbo all'infinito.

Se il testo rispetta tutte le regole, non si scrive nulla.

## 3. Come scrivere la proposta

- Tre righe, con le etichette esatte:
  - sotto-task: `Perché: …` / `Che cosa fare: …` / `Quando è finito: …`
  - storia: `Perché: …` / `Che cosa vogliamo ottenere: …` / `Che cosa sarà diverso: …`
- "Che cosa fare" inizia con un verbo all'infinito (Preparare, Verificare, Chiamare…).
- Usare **solo** le informazioni presenti: titolo, descrizione attuale, storia e obiettivo della storia.
  Non inventare nomi, numeri, date o fatti. Dove manca un'informazione che solo chi ha fatto
  l'attività conosce, scrivere un segnaposto tra parentesi quadre, per esempio `[indicare il fornitore]`.
- Italiano semplice, frasi brevi, niente emoji. Non ripetere dati personali delicati
  (salute, questioni disciplinari): descriverli in modo neutro.
- Mantenere i fatti già scritti dalla persona (date, nomi, quantità) riportandoli nella parte giusta.
- In `problemi` una riga breve con cosa non seguiva la traccia
  (es. "troppo breve; mancano Perché e Quando è finito").

## 4. Inserimento

Una riga per elemento. Il vincolo unico (tipo, rif) impedisce i doppioni:

```sql
insert into proposte_ia (tipo, rif, testo_originale, testo_proposto, problemi)
values ('task', 'ID', 'testo attuale', 'Perché: …\nChe cosa fare: …\nQuando è finito: …', 'troppo breve')
on conflict (tipo, rif) do nothing;
```

Usare stringhe SQL con gli apici raddoppiati (`''`) e `E'…\n…'` per gli a capo.

## 5. Resoconto

Alla fine riportare: quanti candidati letti, quante proposte scritte, quanti elementi già a posto.
Non modificare mai `tasks` o `stories`: la decisione spetta alle persone.
