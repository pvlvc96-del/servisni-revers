-- Servisni revers: nalepi ceo fajl u Supabase > SQL Editor i klikni Run (jednom)

create table public.korisnici (
  uid uuid primary key references auth.users(id) on delete cascade,
  ime text not null,
  promeni_lozinku boolean not null default true  -- true dok korisnik ne izabere svoju lozinku
);

create table public.reversi (
  broj bigint primary key,
  status text not null check (status in ('kreiran', 'poslat', 'vracen', 'storniran')),
  podaci jsonb not null
);

create table public.istorija (
  id bigint generated always as identity primary key,
  broj bigint not null references public.reversi(broj),
  vreme timestamptz not null default now(),
  tip text not null,
  uid uuid,
  ko text not null,
  napomena text not null default ''
);
create index on public.istorija (broj);

create table public.brojac (
  id int primary key check (id = 1),
  poslednji bigint not null
);
insert into public.brojac values (1, 0);

-- Čitanje: samo ljudi upisani u "korisnici". Upis: isključivo kroz funkcije ispod.
create function public.je_korisnik() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.korisnici where uid = auth.uid() and not promeni_lozinku)
$$;

alter table public.korisnici enable row level security;
alter table public.reversi   enable row level security;
alter table public.istorija  enable row level security;
alter table public.brojac    enable row level security;

create policy citanje on public.korisnici for select to authenticated using (uid = (select auth.uid()));
create policy citanje on public.reversi   for select to authenticated using ((select public.je_korisnik()));
create policy citanje on public.istorija  for select to authenticated using ((select public.je_korisnik()));

revoke all on public.korisnici, public.reversi, public.istorija, public.brojac from anon, authenticated;
grant select on public.korisnici, public.reversi, public.istorija to authenticated;

-- Nov revers: broj je uvek za 1 veći od prethodnog, bez rupa i duplikata
create function public.novi_revers(p_podaci jsonb) returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_ime text; v_broj bigint;
begin
  select ime into v_ime from public.korisnici where uid = auth.uid() and not promeni_lozinku;
  if v_ime is null then raise exception 'Nalog nema pristup.'; end if;
  if coalesce(p_podaci->>'klijent', '') = '' then raise exception 'Klijent je obavezan.'; end if;
  update public.brojac set poslednji = poslednji + 1 where id = 1 returning poslednji into v_broj;
  insert into public.reversi values (v_broj, 'kreiran', p_podaci);
  insert into public.istorija (broj, tip, uid, ko) values (v_broj, 'kreiran', auth.uid(), v_ime);
  return v_broj;
end $$;

-- Promena statusa ili podataka. p_verzija = broj zapisa u istoriji koji je korisnik video.
create function public.promeni_revers(p_broj bigint, p_verzija int, p_tip text, p_podaci jsonb default null, p_napomena text default '')
returns void language plpgsql security definer set search_path = '' as $$
declare v_ime text; v_n int;
begin
  select ime into v_ime from public.korisnici where uid = auth.uid() and not promeni_lozinku;
  if v_ime is null then raise exception 'Nalog nema pristup.'; end if;
  if p_tip not in ('kreiran', 'poslat', 'vracen', 'storniran', 'izmenjen') then raise exception 'Nepoznat status.'; end if;
  perform 1 from public.reversi where broj = p_broj for update;
  if not found then raise exception 'Revers ne postoji.'; end if;
  select count(*) into v_n from public.istorija where broj = p_broj;
  if v_n <> p_verzija then
    raise exception 'Neko je u međuvremenu izmenio ovaj revers. Otvori ga ponovo i pokušaj još jednom.';
  end if;
  if p_tip = 'izmenjen' then
    if coalesce(p_podaci->>'klijent', '') = '' then raise exception 'Klijent je obavezan.'; end if;
    update public.reversi set podaci = p_podaci where broj = p_broj;
  else
    update public.reversi set status = p_tip where broj = p_broj;
  end if;
  insert into public.istorija (broj, tip, uid, ko, napomena)
  values (p_broj, p_tip, auth.uid(), v_ime, left(coalesce(p_napomena, ''), 500));
end $$;

-- Poziva se posle promene početne lozinke
create function public.lozinka_promenjena() returns void
language sql security definer set search_path = '' as $$
  update public.korisnici set promeni_lozinku = false where uid = auth.uid()
$$;

revoke execute on function public.lozinka_promenjena() from public, anon;
grant execute on function public.lozinka_promenjena() to authenticated;

revoke execute on function public.je_korisnik(), public.novi_revers(jsonb), public.promeni_revers(bigint, int, text, jsonb, text) from public, anon;
grant execute on function public.je_korisnik(), public.novi_revers(jsonb), public.promeni_revers(bigint, int, text, jsonb, text) to authenticated;

-- Da kolege odmah vide promene bez osvežavanja
alter publication supabase_realtime add table public.istorija;
