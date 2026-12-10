create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create extension if not exists postgis with schema extensions;
create extension if not exists pg_cron;

create type public.blood_group as enum ('O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+');
create type public.user_role as enum ('coordinator', 'donor');
create type public.urgency as enum ('critical', 'urgent', 'scheduled');
create type public.request_status as enum (
  'new', 'matching', 'outreach', 'confirmed', 'fulfilled',
  'needs_human', 'expired', 'cancelled'
);
create type public.outreach_status as enum (
  'queued', 'sent', 'accepted', 'declined', 'no_response',
  'cancelled', 'donated', 'no_show'
);
create type public.message_channel as enum ('simulator', 'whatsapp');
create type public.message_status as enum ('queued', 'sent', 'failed');

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role public.user_role not null default 'donor',
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);

create table public.hospitals (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  name text not null unique,
  area text not null,
  location extensions.geography(Point, 4326) not null,
  phone text,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);

create table public.donors (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  full_name text not null,
  phone text not null unique,
  blood_group public.blood_group not null,
  date_of_birth date not null,
  weight_kg numeric(5, 2) not null check (weight_kg > 0),
  area text not null,
  location extensions.geography(Point, 4326),
  last_donation_at timestamptz,
  is_available boolean not null default true,
  reliability numeric(4, 3) not null default 0.500 check (reliability between 0 and 1),
  total_donations integer not null default 0 check (total_donations >= 0),
  preferred_language text not null default 'en' check (preferred_language in ('en', 'ur')),
  user_id uuid unique references public.profiles(id) on delete set null,
  paused boolean not null default false,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);

create table public.patients (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  full_name text not null,
  blood_group public.blood_group not null,
  condition text not null default 'thalassemia',
  hospital_id uuid not null references public.hospitals(id),
  transfusion_interval_days integer not null check (transfusion_interval_days between 7 and 120),
  units_per_transfusion integer not null check (units_per_transfusion between 1 and 20),
  next_transfusion_at timestamptz not null,
  guardian_name text,
  guardian_phone text,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);

create table public.blood_requests (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  patient_id uuid references public.patients(id) on delete set null,
  hospital_id uuid not null references public.hospitals(id),
  blood_group public.blood_group not null,
  units_needed integer not null check (units_needed between 1 and 20),
  units_confirmed integer not null default 0 check (units_confirmed >= 0),
  units_donated integer not null default 0 check (units_donated >= 0),
  urgency public.urgency not null,
  needed_by timestamptz not null,
  status public.request_status not null default 'new',
  raw_text text,
  parsed_by text not null default 'form' check (parsed_by in ('llm', 'rules', 'form')),
  current_wave integer not null default 0,
  current_radius_km numeric(6, 2) not null default 0,
  wave_deadline timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  check (units_donated <= units_confirmed),
  check (units_confirmed <= units_needed)
);

create table public.outreach (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  request_id uuid not null references public.blood_requests(id) on delete cascade,
  donor_id uuid not null references public.donors(id) on delete restrict,
  wave integer not null check (wave > 0),
  status public.outreach_status not null default 'queued',
  score integer not null check (score between 0 and 100),
  reason text not null,
  response_token text not null unique,
  token_expires_at timestamptz not null,
  responded_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  unique (request_id, donor_id)
);

create table public.messages (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  donor_id uuid not null references public.donors(id) on delete cascade,
  request_id uuid not null references public.blood_requests(id) on delete cascade,
  channel public.message_channel not null default 'simulator',
  body text not null,
  language text not null check (language in ('en', 'ur')),
  status public.message_status not null default 'queued',
  sent_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);

create table public.agent_events (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  request_id uuid references public.blood_requests(id) on delete cascade,
  patient_id uuid references public.patients(id) on delete cascade,
  type text not null,
  title text not null,
  detail text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);

create table public.rotation_slots (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  scheduled_for timestamptz not null,
  unit_index integer not null check (unit_index > 0),
  primary_donor_id uuid references public.donors(id) on delete set null,
  backup_donor_ids uuid[] not null default array[]::uuid[],
  request_id uuid references public.blood_requests(id) on delete set null,
  status text not null default 'planned' check (status in ('planned', 'requested', 'completed', 'cancelled')),
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  unique (patient_id, scheduled_for, unit_index)
);

create table public.settings (
  id integer primary key default 1 check (id = 1),
  demo_mode boolean not null default false,
  auto_simulate_replies boolean not null default false,
  accept_probability numeric(4, 3) not null default 0.400 check (accept_probability between 0 and 1),
  min_age_years integer not null default 18 check (min_age_years >= 18),
  max_age_years integer not null default 60 check (max_age_years <= 65),
  min_weight_kg numeric(5, 2) not null default 50 check (min_weight_kg >= 40),
  min_donation_interval_days integer not null default 90 check (min_donation_interval_days >= 90),
  anti_spam_days integer not null default 7 check (anti_spam_days >= 0),
  quiet_hours_start integer not null default 22 check (quiet_hours_start between 0 and 23),
  quiet_hours_end integer not null default 8 check (quiet_hours_end between 0 and 23),
  app_url text not null default 'http://localhost:3000',
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);

insert into public.settings (id) values (1) on conflict (id) do nothing;

create index donors_group_availability_idx on public.donors (blood_group, is_available, paused);
create index donors_last_donation_idx on public.donors (last_donation_at);
create index requests_status_deadline_idx on public.blood_requests (status, wave_deadline);
create index requests_needed_by_idx on public.blood_requests (needed_by);
create index outreach_request_wave_idx on public.outreach (request_id, wave, status);
create index outreach_donor_date_idx on public.outreach (donor_id, created_at desc);
create index agent_events_request_date_idx on public.agent_events (request_id, created_at desc);
create index messages_request_date_idx on public.messages (request_id, created_at desc);
create index rotation_patient_date_idx on public.rotation_slots (patient_id, scheduled_for);
create index donors_location_gix on public.donors using gist (location);
create index hospitals_location_gix on public.hospitals using gist (location);

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role public.user_role;
begin
  v_role := case
    when new.raw_app_meta_data ->> 'role' = 'coordinator' then 'coordinator'::public.user_role
    else 'donor'::public.user_role
  end;
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(coalesce(new.email, 'Donor'), '@', 1)),
    v_role
  )
  on conflict (id) do update set
    full_name = excluded.full_name,
    role = excluded.role,
    updated_at = pg_catalog.now();
  return new;
end;
$$;

create trigger auth_user_profile_created
after insert on auth.users
for each row execute function public.create_profile_for_new_user();

do $$
declare
  v_table text;
begin
  foreach v_table in array array[
    'profiles', 'hospitals', 'donors', 'patients', 'blood_requests',
    'outreach', 'messages', 'agent_events', 'rotation_slots', 'settings'
  ] loop
    execute pg_catalog.format(
      'create trigger %I before update on public.%I for each row execute function public.set_updated_at()',
      v_table || '_set_updated_at',
      v_table
    );
  end loop;
end;
$$;

create or replace function public.is_coordinator()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'coordinator'::public.user_role
  );
$$;

create or replace function public.is_donor()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'donor'::public.user_role
  );
$$;

create or replace function public.protect_donor_self_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null and not public.is_coordinator() and (
    row(
        new.id, new.full_name, new.phone, new.blood_group, new.date_of_birth,
        new.weight_kg, new.area, new.last_donation_at,
        new.reliability, new.total_donations, new.preferred_language,
        new.user_id, new.paused, new.created_at, new.updated_at
      ) is distinct from row(
        old.id, old.full_name, old.phone, old.blood_group, old.date_of_birth,
        old.weight_kg, old.area, old.last_donation_at,
        old.reliability, old.total_donations, old.preferred_language,
        old.user_id, old.paused, old.created_at, old.updated_at
      )
      or extensions.st_astext(new.location::extensions.geometry)
        is distinct from extensions.st_astext(old.location::extensions.geometry)
  )
  then
    raise exception 'Donors may only update their availability.';
  end if;
  return new;
end;
$$;

create trigger donors_protect_self_update
before update on public.donors
for each row execute function public.protect_donor_self_update();

create or replace function public.assert_coordinator_or_server()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce((select auth.role()), 'postgres') not in ('postgres', 'service_role')
    and not public.is_coordinator()
  then
    raise exception 'Coordinator access required.';
  end if;
end;
$$;

create or replace function public.compatible_groups(recipient public.blood_group)
returns public.blood_group[]
language sql
immutable
set search_path = ''
as $$
  select case recipient
    when 'O-'::public.blood_group then array['O-']::public.blood_group[]
    when 'O+'::public.blood_group then array['O+', 'O-']::public.blood_group[]
    when 'A-'::public.blood_group then array['A-', 'O-']::public.blood_group[]
    when 'A+'::public.blood_group then array['A+', 'A-', 'O+', 'O-']::public.blood_group[]
    when 'B-'::public.blood_group then array['B-', 'O-']::public.blood_group[]
    when 'B+'::public.blood_group then array['B+', 'B-', 'O+', 'O-']::public.blood_group[]
    when 'AB-'::public.blood_group then array['AB-', 'A-', 'B-', 'O-']::public.blood_group[]
    when 'AB+'::public.blood_group then array['AB+', 'AB-', 'A+', 'A-', 'B+', 'B-', 'O+', 'O-']::public.blood_group[]
  end;
$$;

create or replace function public.queue_cancelled_outreach(p_request_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  with cancelled as (
    update public.outreach
    set status = 'cancelled'
    where request_id = p_request_id
      and status in ('queued', 'sent')
    returning donor_id
  ), queued_thanks as (
    insert into public.messages (donor_id, request_id, channel, body, language)
    select
      d.id,
      p_request_id,
      'simulator',
      case when d.preferred_language = 'ur'
        then pg_catalog.format('Assalam o Alaikum %s, is request par ab donor ki zaroorat nahi hai. Aap ke waqt aur madad ka bohat shukriya.', pg_catalog.split_part(d.full_name, ' ', 1))
        else pg_catalog.format('Assalam o Alaikum %s, this request no longer needs a donor response. Thank you so much for your time and generosity.', pg_catalog.split_part(d.full_name, ' ', 1))
      end,
      d.preferred_language
    from cancelled c
    join public.donors d on d.id = c.donor_id
    returning 1
  )
  select pg_catalog.count(*)::integer into v_count from queued_thanks;
  return v_count;
end;
$$;

create or replace function public.transition_request(
  p_request_id uuid,
  p_status public.request_status
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current public.request_status;
  v_allowed boolean;
begin
  perform public.assert_coordinator_or_server();
  select status into v_current
  from public.blood_requests
  where id = p_request_id
  for update;
  if not found then raise exception 'Blood request not found.'; end if;
  if v_current = p_status then return; end if;

  v_allowed := case v_current
    when 'new' then p_status in ('matching', 'cancelled', 'expired')
    when 'matching' then p_status in ('outreach', 'needs_human', 'cancelled', 'expired')
    when 'outreach' then p_status in ('matching', 'confirmed', 'needs_human', 'cancelled', 'expired')
    when 'confirmed' then p_status in ('outreach', 'fulfilled', 'cancelled', 'expired')
    else false
  end;
  if not coalesce(v_allowed, false) then
    raise exception 'Invalid request transition: % -> %.', v_current, p_status;
  end if;
  update public.blood_requests
  set status = p_status,
      wave_deadline = case when p_status in ('fulfilled', 'needs_human', 'expired', 'cancelled') then null else wave_deadline end
  where id = p_request_id;
  if p_status in ('confirmed', 'fulfilled', 'expired', 'cancelled') then
    perform public.queue_cancelled_outreach(p_request_id);
  end if;
end;
$$;

create or replace function public.rank_donors(
  p_request_id uuid,
  p_radius_km numeric,
  p_max_count integer
)
returns table (donor_id uuid, score integer, reason text, distance_km numeric)
language sql
stable
security definer
set search_path = ''
as $$
  with request_data as (
    select r.blood_group, r.urgency, h.location as hospital_location
    from public.blood_requests r
    join public.hospitals h on h.id = r.hospital_id
    where r.id = p_request_id
  ), eligibility as (
    select
      d.id,
      d.blood_group,
      d.reliability,
      d.last_donation_at,
      pg_catalog.round((extensions.st_distance(d.location, rd.hospital_location) / 1000.0)::numeric, 2) as km,
      coalesce(
        extract(epoch from (pg_catalog.now() - (
          select pg_catalog.max(o.created_at) from public.outreach o
          where o.donor_id = d.id and o.status in (
            'queued'::public.outreach_status, 'sent'::public.outreach_status,
            'accepted'::public.outreach_status, 'declined'::public.outreach_status,
            'no_response'::public.outreach_status
          )
        ))) / 86400.0,
        30
      ) as days_since_contact,
      case
        when d.last_donation_at is null then 0.5
        else least(1.0, greatest(0.0,
          extract(epoch from (pg_catalog.now() - d.last_donation_at)) / 86400.0 / 365.0))
      end as donation_recency,
      case when d.blood_group = rd.blood_group then 30.0 else 20.0 end as group_points
    from public.donors d
    cross join request_data rd
    cross join public.settings s
    where d.blood_group = any(public.compatible_groups(rd.blood_group))
      and d.is_available
      and not d.paused
      and d.weight_kg >= s.min_weight_kg
      and pg_catalog.date_part('year', pg_catalog.age(current_date, d.date_of_birth)) between s.min_age_years and s.max_age_years
      and (
        d.last_donation_at is null or
        d.last_donation_at <= pg_catalog.now() - pg_catalog.make_interval(days => s.min_donation_interval_days)
      )
      and (
        rd.urgency = 'critical'::public.urgency or not exists (
          select 1 from public.outreach recent
          where recent.donor_id = d.id
            and recent.created_at >= pg_catalog.now() - pg_catalog.make_interval(days => s.anti_spam_days)
        )
      )
      and not exists (
        select 1 from public.outreach already_contacted
        where already_contacted.request_id = p_request_id and already_contacted.donor_id = d.id
      )
      and d.location is not null
      and extensions.st_dwithin(d.location, rd.hospital_location, p_radius_km * 1000)
  )
  select
    e.id,
    least(100, greatest(0, pg_catalog.round(
      e.group_points
      + greatest(0, 1 - e.km / 40.0) * 25
      + e.reliability * 20
      + e.donation_recency * 15
      + least(1.0, e.days_since_contact / 30.0) * 10
    )::integer)) as score,
    pg_catalog.format(
      '%s blood-group match; %s km away; %s%% reliability',
      case when e.blood_group = rd.blood_group then 'Exact' else 'Compatible' end,
      pg_catalog.to_char(e.km, 'FM999990.0'),
      pg_catalog.round(e.reliability * 100)::integer
    ) as reason,
    e.km
  from eligibility e
  cross join request_data rd
  order by score desc, e.km asc, e.id
  limit greatest(0, p_max_count);
$$;

create or replace function public.start_wave(p_request_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request public.blood_requests%rowtype;
  v_settings public.settings%rowtype;
  v_radius numeric;
  v_tier numeric;
  v_tiers numeric[] := array[5, 10, 20, 40, 100]::numeric[];
  v_wave_size integer;
  v_timeout interval;
  v_deadline timestamptz;
  v_candidates jsonb;
  v_candidate record;
  v_donor public.donors%rowtype;
  v_token text;
  v_link text;
  v_count integer := 0;
  v_local_hour integer;
begin
  select * into v_request from public.blood_requests where id = p_request_id for update;
  if not found then raise exception 'Blood request not found.'; end if;
  if v_request.status not in ('new', 'matching', 'outreach') then return 0; end if;
  select * into v_settings from public.settings where id = 1;
  v_local_hour := extract(hour from (pg_catalog.now() at time zone 'Asia/Karachi'))::integer;

  if v_request.urgency <> 'critical'::public.urgency
    and (v_local_hour >= v_settings.quiet_hours_start or v_local_hour < v_settings.quiet_hours_end)
  then
    v_deadline := (
      (pg_catalog.now() at time zone 'Asia/Karachi')::date
      + case when v_local_hour >= v_settings.quiet_hours_start then 1 else 0 end
      + pg_catalog.make_interval(hours => v_settings.quiet_hours_end)
    ) at time zone 'Asia/Karachi';
    update public.blood_requests
    set status = 'matching', wave_deadline = v_deadline
    where id = p_request_id;
    insert into public.agent_events (request_id, type, title, detail, metadata)
    values (
      p_request_id, 'quiet_hours', 'Outreach delayed until 08:00',
      'Donor contact is paused during 22:00–08:00 Asia/Karachi quiet hours; the wave will begin at 08:00.',
      pg_catalog.jsonb_build_object('resume_at', v_deadline)
    );
    return 0;
  end if;

  if v_request.status = 'new' then
    perform public.transition_request(p_request_id, 'matching');
  end if;
  if v_request.current_radius_km > 0 then
    v_radius := v_request.current_radius_km;
  else
    v_radius := 0;
  end if;
  v_wave_size := least(v_request.units_needed * 3, 8);

  foreach v_tier in array v_tiers loop
    if v_tier <= v_radius then continue; end if;
    select pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object('donor_id', ranked.donor_id, 'score', ranked.score, 'reason', ranked.reason)
      order by ranked.score desc, ranked.distance_km asc
    )
    into v_candidates
    from (
      select * from public.rank_donors(p_request_id, v_tier, v_wave_size)
      order by score desc, distance_km asc
      limit v_wave_size
    ) ranked;
    if coalesce(pg_catalog.jsonb_array_length(v_candidates), 0) > 0 then
      v_radius := v_tier;
      exit;
    end if;
  end loop;

  if coalesce(pg_catalog.jsonb_array_length(v_candidates), 0) = 0 then
    perform public.transition_request(p_request_id, 'needs_human');
    insert into public.agent_events (request_id, type, title, detail, metadata)
    values (
      p_request_id, 'needs_human', 'All donor tiers exhausted',
      'No eligible, compatible donors remain in the 5, 10, 20, 40 km or whole-city search tiers. Please coordinate manually.',
      pg_catalog.jsonb_build_object('last_radius_km', v_request.current_radius_km, 'wave', v_request.current_wave)
    );
    return 0;
  end if;

  if v_settings.demo_mode then
    v_timeout := interval '45 seconds';
  else
    v_timeout := case v_request.urgency
      when 'critical' then interval '10 minutes'
      when 'urgent' then interval '30 minutes'
      else interval '2 hours'
    end;
  end if;
  v_deadline := pg_catalog.now() + v_timeout;
  v_link := coalesce(nullif(v_settings.app_url, ''), 'http://localhost:3000');

  for v_candidate in
    select value from pg_catalog.jsonb_array_elements(v_candidates)
  loop
    select * into v_donor
    from public.donors
    where id = (v_candidate.value ->> 'donor_id')::uuid;
    v_token := pg_catalog.encode(extensions.gen_random_bytes(24), 'hex');
    insert into public.outreach (
      request_id, donor_id, wave, score, reason, response_token, token_expires_at
    ) values (
      p_request_id, v_donor.id, v_request.current_wave + 1,
      (v_candidate.value ->> 'score')::integer,
      v_candidate.value ->> 'reason',
      v_token,
      greatest(v_deadline + interval '24 hours', v_request.needed_by + interval '24 hours')
    );
    insert into public.messages (donor_id, request_id, channel, body, language)
    values (
      v_donor.id,
      p_request_id,
      'simulator',
      case when v_donor.preferred_language = 'ur' then
        pg_catalog.format(
          'Assalam o Alaikum %s, %s blood ki zaroorat hai %s mein, %s tak. Kya aap donate kar sakte hain? Jawab dein: %s/r/%s',
          pg_catalog.split_part(v_donor.full_name, ' ', 1),
          v_request.blood_group,
          (select h.name from public.hospitals h where h.id = v_request.hospital_id),
          pg_catalog.to_char(v_request.needed_by at time zone 'Asia/Karachi', 'DD Mon YYYY HH12:MI AM'),
          v_link,
          v_token
        )
      else
        pg_catalog.format(
          'Assalam o Alaikum %s, %s blood is needed at %s by %s. Can you donate? Reply here: %s/r/%s',
          pg_catalog.split_part(v_donor.full_name, ' ', 1),
          v_request.blood_group,
          (select h.name from public.hospitals h where h.id = v_request.hospital_id),
          pg_catalog.to_char(v_request.needed_by at time zone 'Asia/Karachi', 'DD Mon YYYY HH12:MI AM'),
          v_link,
          v_token
        )
      end,
      v_donor.preferred_language
    );
    v_count := v_count + 1;
  end loop;

  update public.blood_requests
  set current_wave = v_request.current_wave + 1,
      current_radius_km = v_radius,
      wave_deadline = v_deadline
  where id = p_request_id;
  perform public.transition_request(p_request_id, 'outreach');
  insert into public.agent_events (request_id, type, title, detail, metadata)
  values (
    p_request_id, 'wave_started', pg_catalog.format('Wave %s started · %s km radius', v_request.current_wave + 1, v_radius),
    pg_catalog.format(
      'Contacted %s eligible donors, ranked by exact blood-group match, distance, reliability, donation recency, and contact recency. Responses are due by %s Asia/Karachi.',
      v_count,
      pg_catalog.to_char(v_deadline at time zone 'Asia/Karachi', 'DD Mon YYYY HH12:MI AM')
    ),
    pg_catalog.jsonb_build_object('wave', v_request.current_wave + 1, 'radius_km', v_radius, 'donors_contacted', v_count, 'deadline', v_deadline)
  );
  return v_count;
end;
$$;

create or replace function public.respond_to_outreach(p_token text, p_answer text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_outreach public.outreach%rowtype;
  v_request public.blood_requests%rowtype;
  v_donor public.donors%rowtype;
  v_confirmed integer;
begin
  if p_answer not in ('accept', 'decline') then raise exception 'Answer must be accept or decline.'; end if;
  select * into v_outreach from public.outreach where response_token = p_token for update;
  if not found then raise exception 'This response link is invalid.'; end if;
  select * into v_request from public.blood_requests where id = v_outreach.request_id for update;

  if v_outreach.status in ('accepted', 'declined', 'cancelled', 'donated', 'no_show') then
    return pg_catalog.jsonb_build_object(
      'state', case
        when v_request.status in ('confirmed', 'fulfilled') then 'filled'
        when v_request.status in ('cancelled', 'expired', 'needs_human')
          or v_outreach.status in ('cancelled', 'no_show') then 'expired'
        else v_outreach.status::text
      end,
      'status', v_outreach.status::text,
      'request_status', v_request.status::text
    );
  end if;
  if v_outreach.token_expires_at <= pg_catalog.now() then raise exception 'This response link has expired.'; end if;
  if v_request.status in ('confirmed', 'fulfilled') then
    update public.outreach set status = 'cancelled' where id = v_outreach.id;
    return pg_catalog.jsonb_build_object('state', 'filled', 'request_status', v_request.status::text);
  end if;
  if v_request.status in ('cancelled', 'expired', 'needs_human') then
    update public.outreach set status = 'cancelled' where id = v_outreach.id;
    return pg_catalog.jsonb_build_object('state', 'expired', 'request_status', v_request.status::text);
  end if;

  update public.outreach
  set status = case when p_answer = 'accept' then 'accepted'::public.outreach_status else 'declined'::public.outreach_status end,
      responded_at = pg_catalog.now()
  where id = v_outreach.id
  returning * into v_outreach;

  select pg_catalog.count(*)::integer into v_confirmed
  from public.outreach
  where request_id = v_request.id
    and status in ('accepted', 'donated', 'no_show');
  update public.blood_requests set units_confirmed = v_confirmed where id = v_request.id;
  select * into v_donor from public.donors where id = v_outreach.donor_id;
  insert into public.agent_events (request_id, type, title, detail, metadata)
  values (
    v_request.id,
    case when p_answer = 'accept' then 'donor_accepted' else 'donor_declined' end,
    case when p_answer = 'accept' then 'A donor accepted' else 'A donor declined' end,
    pg_catalog.format('%s (%s) %s the %s request.', pg_catalog.split_part(v_donor.full_name, ' ', 1), v_donor.blood_group, case when p_answer = 'accept' then 'accepted' else 'declined' end, v_request.blood_group),
    pg_catalog.jsonb_build_object('outreach_id', v_outreach.id, 'donor_id', v_donor.id, 'answer', p_answer, 'confirmed_units', v_confirmed)
  );

  if v_confirmed >= v_request.units_needed then
    perform public.transition_request(v_request.id, 'confirmed');
    update public.blood_requests set wave_deadline = null where id = v_request.id;
    insert into public.agent_events (request_id, type, title, detail, metadata)
    values (
      v_request.id, 'request_confirmed', 'Enough donors confirmed',
      pg_catalog.format('%s units are confirmed. Remaining pending outreach was cancelled and thank-you messages were queued.', v_confirmed),
      pg_catalog.jsonb_build_object('confirmed_units', v_confirmed, 'units_needed', v_request.units_needed)
    );
    return pg_catalog.jsonb_build_object('state', 'confirmed', 'status', 'accepted', 'request_status', 'confirmed');
  end if;
  return pg_catalog.jsonb_build_object(
    'state', case when p_answer = 'accept' then 'accepted' else 'declined' end,
    'status', v_outreach.status::text,
    'request_status', v_request.status::text
  );
end;
$$;

create or replace function public.get_outreach_by_token(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  select pg_catalog.jsonb_build_object(
    'first_name', pg_catalog.split_part(d.full_name, ' ', 1),
    'hospital_name', h.name,
    'blood_group', r.blood_group,
    'needed_by', r.needed_by,
    'request_status', r.status,
    'outreach_status', o.status,
    'expired', o.token_expires_at <= pg_catalog.now()
      or r.status in ('cancelled', 'expired', 'needs_human')
  )
  into v_result
  from public.outreach o
  join public.blood_requests r on r.id = o.request_id
  join public.hospitals h on h.id = r.hospital_id
  join public.donors d on d.id = o.donor_id
  where o.response_token = p_token;
  if v_result is null then raise exception 'This response link is invalid.'; end if;
  return v_result;
end;
$$;

create or replace function public.agent_tick()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request public.blood_requests%rowtype;
  v_outreach public.outreach%rowtype;
  v_settings public.settings%rowtype;
  v_processed integer := 0;
  v_answer text;
begin
  perform public.assert_coordinator_or_server();
  if not pg_catalog.pg_try_advisory_xact_lock(pg_catalog.hashtext('khoon_connect_agent_tick')) then
    return 0;
  end if;
  select * into v_settings from public.settings where id = 1;

  if v_settings.auto_simulate_replies then
    for v_outreach in
      select o.* from public.outreach o
      join public.messages m on m.request_id = o.request_id and m.donor_id = o.donor_id
      where o.status = 'sent' and m.status = 'sent' and o.token_expires_at > pg_catalog.now()
      order by o.created_at
      for update of o skip locked
      limit 4
    loop
      v_answer := case when pg_catalog.random() < v_settings.accept_probability then 'accept' else 'decline' end;
      perform public.respond_to_outreach(v_outreach.response_token, v_answer);
      v_processed := v_processed + 1;
    end loop;
  end if;

  update public.messages
  set status = 'sent', sent_at = pg_catalog.now()
  where status = 'queued' and channel = 'simulator';
  update public.outreach o
  set status = 'sent'
  where o.status = 'queued'
    and exists (
      select 1 from public.messages m
      where m.request_id = o.request_id and m.donor_id = o.donor_id and m.status = 'sent'
    );

  for v_request in
    select r.* from public.blood_requests r
    where (
      r.status = 'new'
      or (r.status = 'matching' and (r.wave_deadline is null or r.wave_deadline <= pg_catalog.now()))
      or (r.status = 'outreach' and r.wave_deadline <= pg_catalog.now())
    )
    order by r.created_at
    for update skip locked
    limit 100
  loop
    if v_request.needed_by <= pg_catalog.now() then
      perform public.transition_request(v_request.id, 'expired');
      insert into public.agent_events (request_id, type, title, detail)
      values (v_request.id, 'request_expired', 'Request expired', 'The requested time passed before enough donations were completed.');
      v_processed := v_processed + 1;
      continue;
    end if;
    if v_request.status = 'outreach' then
      update public.outreach
      set status = 'no_response'
      where request_id = v_request.id and wave = v_request.current_wave and status in ('queued', 'sent');
      insert into public.agent_events (request_id, type, title, detail, metadata)
      values (
        v_request.id, 'wave_timeout', pg_catalog.format('Wave %s timed out', v_request.current_wave),
        pg_catalog.format('No response arrived before the %s deadline. Pending donors were marked no response; expanding the search radius and starting another wave.', v_request.urgency),
        pg_catalog.jsonb_build_object('wave', v_request.current_wave, 'previous_radius_km', v_request.current_radius_km)
      );
      update public.blood_requests set status = 'matching', wave_deadline = null where id = v_request.id;
    end if;
    perform public.start_wave(v_request.id);
    v_processed := v_processed + 1;
  end loop;

  for v_request in
    select r.* from public.blood_requests r
    where r.status = 'confirmed' and r.needed_by <= pg_catalog.now()
      and r.units_donated < r.units_needed
    order by r.needed_by
    for update skip locked
    limit 100
  loop
    perform public.transition_request(v_request.id, 'expired');
    insert into public.agent_events (request_id, type, title, detail)
    values (v_request.id, 'request_expired', 'Confirmed request expired', 'The needed-by time passed before all confirmed donors were recorded as donated.');
    v_processed := v_processed + 1;
  end loop;
  return v_processed;
end;
$$;

create or replace function public.mark_donation(p_outreach_id uuid, p_outcome text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_outreach public.outreach%rowtype;
  v_request public.blood_requests%rowtype;
  v_donor public.donors%rowtype;
  v_confirmed integer;
  v_donated integer;
begin
  perform public.assert_coordinator_or_server();
  if p_outcome not in ('donated', 'no_show') then raise exception 'Outcome must be donated or no_show.'; end if;
  select * into v_outreach from public.outreach where id = p_outreach_id for update;
  if not found then raise exception 'Outreach record not found.'; end if;
  if v_outreach.status = p_outcome::public.outreach_status then
    select * into v_request from public.blood_requests where id = v_outreach.request_id;
    return pg_catalog.jsonb_build_object('status', v_request.status::text, 'already_recorded', true);
  end if;
  if v_outreach.status not in ('accepted', 'donated', 'no_show') then
    raise exception 'Only an accepted donor can be marked donated or no-show.';
  end if;
  update public.outreach set status = p_outcome::public.outreach_status, responded_at = pg_catalog.now()
  where id = p_outreach_id;
  select * into v_donor from public.donors where id = v_outreach.donor_id for update;
  if p_outcome = 'donated' then
    update public.donors
    set last_donation_at = pg_catalog.now(),
        total_donations = total_donations + 1,
        reliability = ((reliability * total_donations) + 1) / (total_donations + 1)
    where id = v_donor.id;
  end if;
  select * into v_request from public.blood_requests where id = v_outreach.request_id for update;
  select pg_catalog.count(*)::integer into v_confirmed from public.outreach
  where request_id = v_request.id and status in ('accepted', 'donated');
  select pg_catalog.count(*)::integer into v_donated from public.outreach
  where request_id = v_request.id and status = 'donated';
  update public.blood_requests set units_confirmed = v_confirmed, units_donated = v_donated where id = v_request.id;
  insert into public.agent_events (request_id, type, title, detail, metadata)
  values (
    v_request.id,
    case when p_outcome = 'donated' then 'donation_completed' else 'donor_no_show' end,
    case when p_outcome = 'donated' then 'Donation completed' else 'Donor did not arrive' end,
    pg_catalog.format('%s was marked %s by the coordinator.', v_donor.full_name, replace(p_outcome, '_', ' ')),
    pg_catalog.jsonb_build_object('outreach_id', v_outreach.id, 'donor_id', v_donor.id, 'outcome', p_outcome)
  );
  if v_donated >= v_request.units_needed then
    perform public.transition_request(v_request.id, 'fulfilled');
  elsif p_outcome = 'no_show' and v_request.status = 'confirmed' then
    perform public.transition_request(v_request.id, 'outreach');
    update public.blood_requests set wave_deadline = pg_catalog.now() where id = v_request.id;
    perform public.agent_tick();
  end if;
  return pg_catalog.jsonb_build_object('status', (select r.status::text from public.blood_requests r where r.id = v_request.id), 'units_donated', v_donated, 'units_confirmed', v_confirmed);
end;
$$;

create or replace function public.plan_rotation(p_patient_id uuid, p_horizon_days integer default 120)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_patient public.patients%rowtype;
  v_slot_date timestamptz;
  v_unit integer;
  v_primary uuid;
  v_backups uuid[];
  v_used uuid[];
  v_count integer := 0;
begin
  perform public.assert_coordinator_or_server();
  if p_horizon_days < 1 or p_horizon_days > 365 then raise exception 'Horizon must be between 1 and 365 days.'; end if;
  select * into v_patient from public.patients where id = p_patient_id;
  if not found then raise exception 'Patient not found.'; end if;
  delete from public.rotation_slots
  where patient_id = p_patient_id and scheduled_for >= v_patient.next_transfusion_at
    and scheduled_for <= v_patient.next_transfusion_at + pg_catalog.make_interval(days => p_horizon_days)
    and request_id is null;

  v_slot_date := v_patient.next_transfusion_at;
  while v_slot_date <= v_patient.next_transfusion_at + pg_catalog.make_interval(days => p_horizon_days) loop
    v_used := array[]::uuid[];
    for v_unit in 1..v_patient.units_per_transfusion loop
      v_primary := null;
      v_backups := array[]::uuid[];
      select d.id into v_primary
      from public.donors d
      cross join public.settings s
      where d.blood_group = any(public.compatible_groups(v_patient.blood_group))
        and d.is_available and not d.paused and d.weight_kg >= s.min_weight_kg
        and pg_catalog.date_part('year', pg_catalog.age(v_slot_date::date, d.date_of_birth)) between s.min_age_years and s.max_age_years
        and (d.last_donation_at is null or d.last_donation_at + pg_catalog.make_interval(days => s.min_donation_interval_days) <= v_slot_date)
        and not d.id = any(v_used)
      order by
        (select pg_catalog.count(*) from public.rotation_slots existing where existing.primary_donor_id = d.id) asc,
        (select pg_catalog.max(existing.scheduled_for) from public.rotation_slots existing where existing.primary_donor_id = d.id) asc nulls first,
        (d.blood_group <> v_patient.blood_group),
        d.reliability desc,
        d.id
      limit 1;
      if v_primary is not null then
        v_used := pg_catalog.array_append(v_used, v_primary);
        select coalesce(pg_catalog.array_agg(candidate.id order by candidate.assignment_count, candidate.last_assigned nulls first, candidate.id), array[]::uuid[])
        into v_backups
        from (
          select d.id,
            (select pg_catalog.count(*) from public.rotation_slots existing where existing.primary_donor_id = d.id) as assignment_count,
            (select pg_catalog.max(existing.scheduled_for) from public.rotation_slots existing where existing.primary_donor_id = d.id) as last_assigned
          from public.donors d
          cross join public.settings s
          where d.blood_group = any(public.compatible_groups(v_patient.blood_group))
            and d.is_available and not d.paused and d.weight_kg >= s.min_weight_kg
            and pg_catalog.date_part('year', pg_catalog.age(v_slot_date::date, d.date_of_birth)) between s.min_age_years and s.max_age_years
            and (d.last_donation_at is null or d.last_donation_at + pg_catalog.make_interval(days => s.min_donation_interval_days) <= v_slot_date)
            and not d.id = any(v_used)
          order by assignment_count, last_assigned nulls first, (d.blood_group <> v_patient.blood_group), d.reliability desc
          limit 2
        ) candidate;
        v_used := v_used || v_backups;
      end if;
      insert into public.rotation_slots (patient_id, scheduled_for, unit_index, primary_donor_id, backup_donor_ids, status)
      values (p_patient_id, v_slot_date, v_unit, v_primary, v_backups, 'planned')
      on conflict (patient_id, scheduled_for, unit_index) do update
      set primary_donor_id = excluded.primary_donor_id,
          backup_donor_ids = excluded.backup_donor_ids,
          status = case when public.rotation_slots.request_id is null then 'planned' else public.rotation_slots.status end,
          updated_at = pg_catalog.now();
      v_count := v_count + 1;
    end loop;
    v_slot_date := v_slot_date + pg_catalog.make_interval(days => v_patient.transfusion_interval_days);
  end loop;
  insert into public.agent_events (patient_id, type, title, detail, metadata)
  values (
    p_patient_id, 'rotation_planned', 'Donor rotation planned',
    pg_catalog.format('Planned %s unit slots over the next %s days with least-recently-assigned eligible donors.', v_count, p_horizon_days),
    pg_catalog.jsonb_build_object('slots', v_count, 'horizon_days', p_horizon_days)
  );
  return v_count;
end;
$$;

create or replace function public.open_due_rotation_requests()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_group record;
  v_slot public.rotation_slots%rowtype;
  v_patient public.patients%rowtype;
  v_request_id uuid;
  v_donor_id uuid;
  v_donor public.donors%rowtype;
  v_token text;
  v_deadline timestamptz;
  v_app_url text;
  v_count integer := 0;
begin
  if not pg_catalog.pg_try_advisory_xact_lock(pg_catalog.hashtext('khoon_connect_rotation_open')) then
    return 0;
  end if;
  select s.app_url into v_app_url from public.settings s where s.id = 1;
  for v_group in
    select s.patient_id, s.scheduled_for
    from public.rotation_slots s
    where s.status = 'planned'
      and s.request_id is null
      and s.scheduled_for::date = (pg_catalog.now() at time zone 'Asia/Karachi')::date + 3
    group by s.patient_id, s.scheduled_for
  loop
    select * into v_patient from public.patients where id = v_group.patient_id;
    insert into public.blood_requests (
      patient_id, hospital_id, blood_group, units_needed, urgency, needed_by,
      status, parsed_by, raw_text
    ) values (
      v_patient.id, v_patient.hospital_id, v_patient.blood_group,
      (select pg_catalog.count(*)::integer from public.rotation_slots x where x.patient_id = v_patient.id and x.scheduled_for = v_group.scheduled_for),
      'scheduled', v_group.scheduled_for, 'new', 'form',
      'Automatically opened from the patient donor rotation plan.'
    ) returning id into v_request_id;
    v_deadline := pg_catalog.now() + interval '2 hours';

    for v_slot in
      select * from public.rotation_slots s
      where s.patient_id = v_group.patient_id and s.scheduled_for = v_group.scheduled_for
      order by s.unit_index
    loop
      foreach v_donor_id in array pg_catalog.array_prepend(v_slot.primary_donor_id, v_slot.backup_donor_ids) loop
        if v_donor_id is null or exists (select 1 from public.outreach o where o.request_id = v_request_id and o.donor_id = v_donor_id) then
          continue;
        end if;
        select * into v_donor from public.donors where id = v_donor_id;
        v_token := pg_catalog.encode(extensions.gen_random_bytes(24), 'hex');
        insert into public.outreach (
          request_id, donor_id, wave, score, reason, response_token, token_expires_at
        ) values (
          v_request_id, v_donor.id, 1, 100,
          pg_catalog.format('Pre-ranked rotation donor for unit %s; eligible on the scheduled transfusion date.', v_slot.unit_index),
          v_token, greatest(v_deadline + interval '24 hours', v_group.scheduled_for + interval '24 hours')
        );
        insert into public.messages (donor_id, request_id, channel, body, language)
        values (
          v_donor.id, v_request_id, 'simulator',
          case when v_donor.preferred_language = 'ur' then
            pg_catalog.format('Assalam o Alaikum %s, %s blood ki zaroorat hai %s mein, %s ko. Kya aap donate kar sakte hain? Jawab dein: %s/r/%s',
              pg_catalog.split_part(v_donor.full_name, ' ', 1), v_patient.blood_group,
              (select h.name from public.hospitals h where h.id = v_patient.hospital_id),
              pg_catalog.to_char(v_group.scheduled_for at time zone 'Asia/Karachi', 'DD Mon YYYY'),
              coalesce(nullif(v_app_url, ''), 'http://localhost:3000'), v_token)
          else
            pg_catalog.format('Assalam o Alaikum %s, %s blood is needed at %s on %s. Can you donate? Reply here: %s/r/%s',
              pg_catalog.split_part(v_donor.full_name, ' ', 1), v_patient.blood_group,
              (select h.name from public.hospitals h where h.id = v_patient.hospital_id),
              pg_catalog.to_char(v_group.scheduled_for at time zone 'Asia/Karachi', 'DD Mon YYYY'),
              coalesce(nullif(v_app_url, ''), 'http://localhost:3000'), v_token)
          end,
          v_donor.preferred_language
        );
      end loop;
      update public.rotation_slots
      set request_id = v_request_id, status = 'requested'
      where id = v_slot.id;
    end loop;

    perform public.transition_request(v_request_id, 'matching');
    perform public.transition_request(v_request_id, 'outreach');
    update public.blood_requests
    set current_wave = 1, current_radius_km = 40, wave_deadline = v_deadline
    where id = v_request_id;
    insert into public.agent_events (request_id, patient_id, type, title, detail, metadata)
    values (
      v_request_id, v_patient.id, 'rotation_request_opened', 'Scheduled rotation request opened',
      'The first donor wave uses the patient’s pre-ranked primary donors and backups from the rotation plan.',
      pg_catalog.jsonb_build_object('scheduled_for', v_group.scheduled_for)
    );
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

create or replace function public.reset_demo()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lrh uuid;
  v_kth uuid;
  v_donor uuid;
  v_request uuid;
begin
  perform public.assert_coordinator_or_server();
  truncate table public.outreach, public.messages, public.agent_events, public.rotation_slots, public.blood_requests restart identity cascade;
  select id into v_lrh from public.hospitals where name = 'Lady Reading Hospital';
  select id into v_kth from public.hospitals where name = 'Khyber Teaching Hospital';
  insert into public.blood_requests (hospital_id, blood_group, units_needed, urgency, needed_by, status, parsed_by, raw_text)
  values (v_lrh, 'B-'::public.blood_group, 2, 'urgent', pg_catalog.now() + interval '18 hours', 'new', 'rules', 'B- blood needed at Lady Reading Hospital, 2 units')
  returning id into v_request;
  insert into public.agent_events (request_id, type, title, detail)
  values (v_request, 'demo_reset', 'Demo data restored', 'A sample request is waiting for the agent to start a new donor wave.');
  insert into public.blood_requests (hospital_id, blood_group, units_needed, urgency, needed_by, status, parsed_by, raw_text)
  values (v_kth, 'O+'::public.blood_group, 1, 'scheduled', pg_catalog.now() + interval '5 days', 'needs_human', 'form', 'O+ request at Khyber Teaching Hospital')
  returning id into v_request;
  insert into public.agent_events (request_id, type, title, detail)
  values (v_request, 'needs_human', 'Human follow-up needed', 'This seeded request demonstrates the coordinator escalation alert.');
  update public.settings set demo_mode = true, auto_simulate_replies = false, accept_probability = 0.4 where id = 1;
end;
$$;

create or replace function public.get_public_stats()
returns table (donors bigint, fulfilled bigint, avg_minutes_to_confirm numeric)
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select pg_catalog.count(*) from public.donors),
    (select pg_catalog.count(*) from public.blood_requests where status = 'fulfilled'),
    (select coalesce(pg_catalog.round(pg_catalog.avg(extract(epoch from (first_response.responded_at - r.created_at)) / 60)::numeric, 1), 0)
     from public.blood_requests r
     join lateral (
       select pg_catalog.min(o.responded_at) as responded_at
       from public.outreach o
       where o.request_id = r.id and o.status in ('accepted', 'donated')
     ) first_response on first_response.responded_at is not null);
$$;

create or replace function public.trigger_next_transfusion_now(p_patient_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_patient public.patients%rowtype;
  v_request_id uuid;
begin
  perform public.assert_coordinator_or_server();
  select * into v_patient from public.patients where id = p_patient_id;
  if not found then raise exception 'Patient not found.'; end if;
  insert into public.blood_requests (
    patient_id, hospital_id, blood_group, units_needed, urgency, needed_by,
    status, parsed_by, raw_text
  ) values (
    v_patient.id, v_patient.hospital_id, v_patient.blood_group,
    v_patient.units_per_transfusion, 'urgent',
    greatest(v_patient.next_transfusion_at, pg_catalog.now() + interval '6 hours'),
    'new', 'form', 'Triggered early from the patient rotation page.'
  ) returning id into v_request_id;
  perform public.agent_tick();
  return v_request_id;
end;
$$;

create view public.donors_public
with (security_invoker = true)
as
select
  d.id,
  pg_catalog.split_part(d.full_name, ' ', 1) as first_name,
  d.blood_group,
  d.area,
  extensions.st_y(d.location::extensions.geometry) as latitude,
  extensions.st_x(d.location::extensions.geometry) as longitude
from public.donors d
where d.location is not null;

create view public.hospitals_public
with (security_invoker = true)
as
select
  h.id,
  h.name,
  h.area,
  extensions.st_y(h.location::extensions.geometry) as latitude,
  extensions.st_x(h.location::extensions.geometry) as longitude
from public.hospitals h;

revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.create_profile_for_new_user() from public, anon, authenticated;
revoke all on function public.protect_donor_self_update() from public, anon, authenticated;
revoke all on function public.is_coordinator() from public, anon;
revoke all on function public.is_donor() from public, anon;
revoke all on function public.assert_coordinator_or_server() from public, anon, authenticated;
revoke all on function public.queue_cancelled_outreach(uuid) from public, anon, authenticated;
revoke all on function public.compatible_groups(public.blood_group) from public, anon;
revoke all on function public.transition_request(uuid, public.request_status) from public, anon;
revoke all on function public.agent_tick() from public, anon;
revoke all on function public.mark_donation(uuid, text) from public, anon;
revoke all on function public.plan_rotation(uuid, integer) from public, anon;
revoke all on function public.reset_demo() from public, anon;
revoke all on function public.trigger_next_transfusion_now(uuid) from public, anon;
revoke all on function public.get_public_stats() from public;
revoke all on function public.get_outreach_by_token(text) from public;
revoke all on function public.respond_to_outreach(text, text) from public;

alter table public.profiles enable row level security;
alter table public.hospitals enable row level security;
alter table public.donors enable row level security;
alter table public.patients enable row level security;
alter table public.blood_requests enable row level security;
alter table public.outreach enable row level security;
alter table public.messages enable row level security;
alter table public.agent_events enable row level security;
alter table public.rotation_slots enable row level security;
alter table public.settings enable row level security;

create policy "coordinators manage profiles" on public.profiles
for all to authenticated using (public.is_coordinator()) with check (public.is_coordinator());
create policy "coordinators manage hospitals" on public.hospitals
for all to authenticated using (public.is_coordinator()) with check (public.is_coordinator());
create policy "donors read hospitals" on public.hospitals
for select to authenticated using (public.is_donor());
create policy "coordinators manage donors" on public.donors
for all to authenticated using (public.is_coordinator()) with check (public.is_coordinator());
create policy "donors read own donor row" on public.donors
for select to authenticated using (user_id = (select auth.uid()));
create policy "donors update own donor row" on public.donors
for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "coordinators manage patients" on public.patients
for all to authenticated using (public.is_coordinator()) with check (public.is_coordinator());
create policy "coordinators manage blood requests" on public.blood_requests
for all to authenticated using (public.is_coordinator()) with check (public.is_coordinator());
create policy "coordinators manage outreach" on public.outreach
for all to authenticated using (public.is_coordinator()) with check (public.is_coordinator());
create policy "donors read own outreach" on public.outreach
for select to authenticated using (
  exists (select 1 from public.donors d where d.id = donor_id and d.user_id = (select auth.uid()))
);
create policy "coordinators manage messages" on public.messages
for all to authenticated using (public.is_coordinator()) with check (public.is_coordinator());
create policy "donors read own messages" on public.messages
for select to authenticated using (
  exists (select 1 from public.donors d where d.id = donor_id and d.user_id = (select auth.uid()))
);
create policy "coordinators manage agent events" on public.agent_events
for all to authenticated using (public.is_coordinator()) with check (public.is_coordinator());
create policy "coordinators manage rotation slots" on public.rotation_slots
for all to authenticated using (public.is_coordinator()) with check (public.is_coordinator());
create policy "coordinators manage settings" on public.settings
for all to authenticated using (public.is_coordinator()) with check (public.is_coordinator());

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.profiles, public.hospitals, public.donors,
  public.patients, public.blood_requests, public.outreach, public.messages,
  public.agent_events, public.rotation_slots, public.settings to authenticated;
grant select on public.donors_public, public.hospitals_public to authenticated;
grant execute on function public.get_public_stats() to anon, authenticated;
grant execute on function public.compatible_groups(public.blood_group) to authenticated;
grant execute on function public.is_coordinator() to authenticated;
grant execute on function public.is_donor() to authenticated;
grant execute on function public.transition_request(uuid, public.request_status) to authenticated;
grant execute on function public.agent_tick() to authenticated;
grant execute on function public.mark_donation(uuid, text) to authenticated;
grant execute on function public.plan_rotation(uuid, integer) to authenticated;
grant execute on function public.reset_demo() to authenticated;
grant execute on function public.trigger_next_transfusion_now(uuid) to authenticated;
grant execute on function public.get_outreach_by_token(text) to anon, authenticated;
grant execute on function public.respond_to_outreach(text, text) to anon, authenticated;
revoke all on function public.rank_donors(uuid, numeric, integer) from public, anon, authenticated;
revoke all on function public.start_wave(uuid) from public, anon, authenticated;
revoke all on function public.open_due_rotation_requests() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_catalog.pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_catalog.pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'blood_requests') then
      alter publication supabase_realtime add table public.blood_requests;
    end if;
    if not exists (select 1 from pg_catalog.pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'outreach') then
      alter publication supabase_realtime add table public.outreach;
    end if;
    if not exists (select 1 from pg_catalog.pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages') then
      alter publication supabase_realtime add table public.messages;
    end if;
    if not exists (select 1 from pg_catalog.pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'agent_events') then
      alter publication supabase_realtime add table public.agent_events;
    end if;
  end if;
end;
$$;

do $$
begin
  perform cron.unschedule(jobid) from cron.job where jobname = 'khoon-connect-agent-tick';
  perform cron.schedule('khoon-connect-agent-tick', '20 seconds', 'select public.agent_tick()');
  perform cron.unschedule(jobid) from cron.job where jobname = 'khoon-connect-rotation-daily';
  perform cron.schedule('khoon-connect-rotation-daily', '10 0 * * *', 'select public.open_due_rotation_requests()');
end;
$$;
