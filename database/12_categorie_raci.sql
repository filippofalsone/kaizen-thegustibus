-- =====================================================================
--  CATEGORIE E MATRICE RACI (versione 2.3)
--  Le categorie dei sotto-task sono le attività della Matrice RACI,
--  divise per area; ognuna ha un referente (lettera A).
--  Leggono tutti; modificano solo amministratori e super utente.
--  Eseguire UNA volta in SQL Editor. Si può rieseguire.
-- =====================================================================
create table if not exists public.categorie (
  id      text primary key,
  area    text not null,
  nome    text not null unique,
  ordine  integer not null default 0,
  attiva  boolean not null default true,
  updated_at timestamptz not null default now(),
  updated_by text
);
create table if not exists public.raci (
  categoria text not null references public.categorie(id) on update cascade on delete cascade,
  persona   text not null references public.people(name)  on update cascade on delete cascade,
  lettera   text not null check (lettera in ('R','A','C','I')),
  primary key (categoria, persona)
);
-- una sola A (referente) per attività
create unique index if not exists raci_una_a on public.raci (categoria) where lettera = 'A';

alter table public.categorie enable row level security;
alter table public.raci      enable row level security;
drop policy if exists categorie_read  on public.categorie;
drop policy if exists categorie_write on public.categorie;
drop policy if exists raci_read  on public.raci;
drop policy if exists raci_write on public.raci;
create policy categorie_read  on public.categorie for select to authenticated using (public.is_member());
create policy categorie_write on public.categorie for all    to authenticated using (public.is_admin()) with check (public.is_admin());
create policy raci_read  on public.raci for select to authenticated using (public.is_member());
create policy raci_write on public.raci for all    to authenticated using (public.is_admin()) with check (public.is_admin());
grant select, insert, update, delete on public.categorie, public.raci to authenticated;
revoke all on public.categorie, public.raci from anon;

-- Matrice RACI – bacheca 12/2026
insert into public.categorie(id,area,nome,ordine) values
('C01','Direzione e organizzazione','Strategia, budget e obiettivi annuali',1),
('C02','Direzione e organizzazione','Organigramma, ruoli e mansionario',2),
('C03','Direzione e organizzazione','Decisione di nuove assunzioni',3),
('C04','Direzione e organizzazione','Premi e politiche retributive',4),
('C05','Amministrazione e personale','Contabilità, fatturazione e paghe',5),
('C06','Amministrazione e personale','Contratti, presenze e pratiche del personale',6),
('C07','Amministrazione e personale','Selezione del personale (colloqui)',7),
('C08','Amministrazione e personale','Criteri per ferie, permessi e riconoscimenti',8),
('C09','Amministrazione e personale','Piano ferie e permessi di reparto',9),
('C10','Amministrazione e personale','Incontri individuali periodici con la propria squadra',10),
('C11','Amministrazione e personale','Casi delicati (conflitti, collaboratori che vogliono lasciare)',11),
('C12','Amministrazione e personale','Acquisti e rapporti con i fornitori',12),
('C13','Cucina e produzione','Pianificazione della produzione e mise en place',13),
('C14','Cucina e produzione','Turni della cucina',14),
('C15','Cucina e produzione','Coordinamento della linea nei servizi di punta',15),
('C16','Cucina e produzione','Produzione de I Pronti',16),
('C17','HACCP e pizzeria','Piano di autocontrollo e autoverifiche HACCP',17),
('C18','HACCP e pizzeria','Formazione HACCP del personale',18),
('C19','HACCP e pizzeria','Standard e schede tecniche di pizzeria e laboratorio',19),
('C20','HACCP e pizzeria','Coordinamento pizzeria–cucina nel servizio',20),
('C21','Sala','Organizzazione del servizio in sala',21),
('C22','Sala','Turni della sala',22),
('C23','Sala','Prenotazioni e comunicazione alla cucina (gruppi, eventi)',23),
('C24','Sala','Pulizie di sala e aree comuni',24),
('C25','Sala','Reclami e recensioni dei clienti',25),
('C26','Menù e I Pronti','Proposta di nuovi piatti e referenze',26),
('C27','Menù e I Pronti','Verifica di fattibilità (tempi, attrezzature, confezionamento)',27),
('C28','Menù e I Pronti','Approvazione e calendario dei lanci',28),
('C29','Menù e I Pronti','Sviluppo commerciale de I Pronti (Conad, punti vendita)',29),
('C30','Formazione e procedure','Inserimento e affiancamento dei nuovi in cucina',30),
('C31','Formazione e procedure','Inserimento e affiancamento dei nuovi in sala',31),
('C32','Formazione e procedure','Manuale staff e procedure di sala',32),
('C33','Formazione e procedure','Standard e procedure di cucina',33),
('C34','Comunicazione e miglioramento','Stand-up quotidiano',34),
('C35','Comunicazione e miglioramento','Retrospettive e miglioramento continuo',35)
on conflict (id) do nothing;
insert into public.raci(categoria,persona,lettera) values
('C01','Luigi','A'),
('C02','Luigi','A'),
('C03','Luigi','A'),
('C04','Luigi','A'),
('C05','Luigi','A'),
('C06','Erica','A'),
('C07','Luigi','A'),
('C08','Luigi','A'),
('C09','Erica','A'),
('C10','Luigi','A'),
('C11','Luigi','A'),
('C12','Tino','A'),
('C13','Andrea Andreoletti','A'),
('C14','Andrea Andreoletti','A'),
('C15','Andrea Andreoletti','A'),
('C16','Andrea Andreoletti','A'),
('C17','Andrea Zavaglio','A'),
('C18','Andrea Zavaglio','A'),
('C19','Andrea Zavaglio','A'),
('C20','Andrea Zavaglio','A'),
('C21','Manuel','A'),
('C22','Manuel','A'),
('C23','Manuel','A'),
('C24','Manuel','A'),
('C25','Manuel','A'),
('C26','Luigi','A'),
('C27','Andrea Andreoletti','A'),
('C28','Luigi','A'),
('C29','Luigi','A'),
('C30','Andrea Andreoletti','A'),
('C31','Luigi','A'),
('C32','Manuel','A'),
('C33','Andrea Andreoletti','A'),
('C34','Erica','A'),
('C35','Luigi','A')
on conflict do nothing;

-- Fase delle storie: "In valutazione" diventa "Da fare" (versione 2.3)
update public.stories set phase = 'Da fare' where phase = 'In valutazione';
