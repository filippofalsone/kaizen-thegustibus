-- =====================================================================
--  24 – Matrice RACI completa (versione 2.17)
--  Oltre al referente (A) carica, per ogni attività, chi esegue (R),
--  chi va consultato prima (C) e chi va informato dopo (I),
--  dalla "Matrice RACI – bozza" di dicembre 2026.
--  Le righe A (referenti) non vengono toccate: si gestiscono dall'app.
--  Dove la matrice dice "A/R" resta la sola A (il referente esegue anche).
--  Gli "Assistenti di sala" non sono persone dell'app e non sono inclusi.
--  Va eseguito dopo aver creato le persone (tabella people).
--  Si può rieseguire: riporta R, C e I delle attività elencate
--  esattamente come nella matrice.
-- =====================================================================
drop table if exists _raci_rci;
create temp table _raci_rci(cat_nome text, persona text, lettera text);
insert into _raci_rci(cat_nome,persona,lettera) values
  ('Strategia, budget e obiettivi annuali','Erica','C'),
  ('Strategia, budget e obiettivi annuali','Andrea Andreoletti','I'),
  ('Strategia, budget e obiettivi annuali','Andrea Zavaglio','I'),
  ('Strategia, budget e obiettivi annuali','Manuel','I'),
  ('Strategia, budget e obiettivi annuali','Domenico','I'),
  ('Strategia, budget e obiettivi annuali','Tino','C'),
  ('Organigramma, ruoli e mansionario','Erica','R'),
  ('Organigramma, ruoli e mansionario','Andrea Andreoletti','C'),
  ('Organigramma, ruoli e mansionario','Andrea Zavaglio','C'),
  ('Organigramma, ruoli e mansionario','Manuel','I'),
  ('Organigramma, ruoli e mansionario','Carla','I'),
  ('Organigramma, ruoli e mansionario','Domenico','I'),
  ('Organigramma, ruoli e mansionario','Tino','C'),
  ('Decisione di nuove assunzioni','Erica','C'),
  ('Decisione di nuove assunzioni','Andrea Andreoletti','C'),
  ('Decisione di nuove assunzioni','Andrea Zavaglio','C'),
  ('Decisione di nuove assunzioni','Manuel','I'),
  ('Premi e politiche retributive','Erica','C'),
  ('Premi e politiche retributive','Andrea Andreoletti','C'),
  ('Premi e politiche retributive','Andrea Zavaglio','C'),
  ('Premi e politiche retributive','Manuel','I'),
  ('Contabilità, fatturazione e paghe','Erica','R'),
  ('Contratti, presenze e pratiche del personale','Luigi','C'),
  ('Selezione del personale (colloqui)','Erica','C'),
  ('Selezione del personale (colloqui)','Andrea Andreoletti','C'),
  ('Selezione del personale (colloqui)','Andrea Zavaglio','C'),
  ('Selezione del personale (colloqui)','Manuel','C'),
  ('Criteri per ferie, permessi e riconoscimenti','Erica','R'),
  ('Criteri per ferie, permessi e riconoscimenti','Andrea Andreoletti','C'),
  ('Criteri per ferie, permessi e riconoscimenti','Andrea Zavaglio','C'),
  ('Criteri per ferie, permessi e riconoscimenti','Manuel','I'),
  ('Piano ferie e permessi di reparto','Luigi','I'),
  ('Piano ferie e permessi di reparto','Andrea Andreoletti','R'),
  ('Piano ferie e permessi di reparto','Andrea Zavaglio','C'),
  ('Piano ferie e permessi di reparto','Manuel','R'),
  ('Incontri individuali periodici con la propria squadra','Andrea Andreoletti','R'),
  ('Incontri individuali periodici con la propria squadra','Andrea Zavaglio','R'),
  ('Incontri individuali periodici con la propria squadra','Manuel','R'),
  ('Casi delicati (conflitti, collaboratori che vogliono lasciare)','Erica','I'),
  ('Casi delicati (conflitti, collaboratori che vogliono lasciare)','Andrea Andreoletti','C'),
  ('Casi delicati (conflitti, collaboratori che vogliono lasciare)','Andrea Zavaglio','C'),
  ('Casi delicati (conflitti, collaboratori che vogliono lasciare)','Manuel','C'),
  ('Acquisti e rapporti con i fornitori','Luigi','I'),
  ('Acquisti e rapporti con i fornitori','Erica','C'),
  ('Acquisti e rapporti con i fornitori','Andrea Andreoletti','C'),
  ('Acquisti e rapporti con i fornitori','Andrea Zavaglio','C'),
  ('Acquisti e rapporti con i fornitori','Manuel','C'),
  ('Pianificazione della produzione e mise en place','Andrea Zavaglio','C'),
  ('Pianificazione della produzione e mise en place','Manuel','C'),
  ('Pianificazione della produzione e mise en place','Tino','I'),
  ('Turni della cucina','Erica','I'),
  ('Turni della cucina','Andrea Zavaglio','C'),
  ('Coordinamento della linea nei servizi di punta','Andrea Zavaglio','C'),
  ('Coordinamento della linea nei servizi di punta','Manuel','I'),
  ('Produzione de I Pronti','Andrea Zavaglio','C'),
  ('Piano di autocontrollo e autoverifiche HACCP','Luigi','I'),
  ('Piano di autocontrollo e autoverifiche HACCP','Erica','C'),
  ('Piano di autocontrollo e autoverifiche HACCP','Andrea Andreoletti','C'),
  ('Formazione HACCP del personale','Andrea Andreoletti','C'),
  ('Formazione HACCP del personale','Manuel','C'),
  ('Formazione HACCP del personale','Carla','C'),
  ('Standard e schede tecniche di pizzeria e laboratorio','Andrea Andreoletti','C'),
  ('Coordinamento pizzeria–cucina nel servizio','Andrea Andreoletti','C'),
  ('Coordinamento pizzeria–cucina nel servizio','Manuel','I'),
  ('Organizzazione del servizio in sala','Carla','C'),
  ('Turni della sala','Erica','I'),
  ('Prenotazioni e comunicazione alla cucina (gruppi, eventi)','Andrea Andreoletti','I'),
  ('Prenotazioni e comunicazione alla cucina (gruppi, eventi)','Andrea Zavaglio','I'),
  ('Pulizie di sala e aree comuni','Erica','I'),
  ('Reclami e recensioni dei clienti','Luigi','I'),
  ('Reclami e recensioni dei clienti','Andrea Andreoletti','C'),
  ('Reclami e recensioni dei clienti','Andrea Zavaglio','C'),
  ('Proposta di nuovi piatti e referenze','Andrea Andreoletti','C'),
  ('Proposta di nuovi piatti e referenze','Andrea Zavaglio','C'),
  ('Proposta di nuovi piatti e referenze','Manuel','C'),
  ('Proposta di nuovi piatti e referenze','Domenico','R'),
  ('Proposta di nuovi piatti e referenze','Tino','C'),
  ('Verifica di fattibilità (tempi, attrezzature, confezionamento)','Luigi','I'),
  ('Verifica di fattibilità (tempi, attrezzature, confezionamento)','Andrea Zavaglio','R'),
  ('Verifica di fattibilità (tempi, attrezzature, confezionamento)','Domenico','C'),
  ('Verifica di fattibilità (tempi, attrezzature, confezionamento)','Tino','C'),
  ('Approvazione e calendario dei lanci','Erica','I'),
  ('Approvazione e calendario dei lanci','Andrea Andreoletti','C'),
  ('Approvazione e calendario dei lanci','Andrea Zavaglio','C'),
  ('Approvazione e calendario dei lanci','Manuel','C'),
  ('Approvazione e calendario dei lanci','Domenico','R'),
  ('Approvazione e calendario dei lanci','Tino','I'),
  ('Sviluppo commerciale de I Pronti (Conad, punti vendita)','Erica','C'),
  ('Sviluppo commerciale de I Pronti (Conad, punti vendita)','Domenico','R'),
  ('Inserimento e affiancamento dei nuovi in cucina','Andrea Zavaglio','C'),
  ('Inserimento e affiancamento dei nuovi in sala','Manuel','R'),
  ('Inserimento e affiancamento dei nuovi in sala','Carla','R'),
  ('Manuale staff e procedure di sala','Carla','R'),
  ('Standard e procedure di cucina','Andrea Zavaglio','R'),
  ('Stand-up quotidiano','Luigi','I'),
  ('Stand-up quotidiano','Andrea Andreoletti','R'),
  ('Stand-up quotidiano','Andrea Zavaglio','R'),
  ('Stand-up quotidiano','Manuel','R'),
  ('Retrospettive e miglioramento continuo','Erica','C'),
  ('Retrospettive e miglioramento continuo','Andrea Andreoletti','C'),
  ('Retrospettive e miglioramento continuo','Andrea Zavaglio','C'),
  ('Retrospettive e miglioramento continuo','Manuel','C'),
  ('Retrospettive e miglioramento continuo','Carla','C'),
  ('Retrospettive e miglioramento continuo','Domenico','C'),
  ('Retrospettive e miglioramento continuo','Tino','C');

-- toglie le R, C e I che non sono più nella matrice (solo per le attività elencate)
delete from public.raci r
 using public.categorie c
 where c.id = r.categoria
   and r.lettera in ('R','C','I')
   and c.nome in (select cat_nome from _raci_rci)
   and not exists (select 1 from _raci_rci x where x.cat_nome = c.nome and x.persona = r.persona);

-- inserisce o aggiorna R, C e I (mai sopra un referente A)
insert into public.raci(categoria, persona, lettera)
select c.id, x.persona, x.lettera
  from _raci_rci x
  join public.categorie c on c.nome = x.cat_nome
  join public.people p on p.name = x.persona
on conflict (categoria, persona) do update
  set lettera = excluded.lettera
  where public.raci.lettera <> 'A';

drop table if exists _raci_rci;
