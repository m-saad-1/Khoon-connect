-- Peshawar hospital and donor coordinates below are approximate and for demo use only.
insert into public.hospitals (name, area, location, phone)
values
  ('Lady Reading Hospital', 'Khyber Bazaar', 'SRID=4326;POINT(71.5715 34.0089)', '+929192218000'),
  ('Khyber Teaching Hospital', 'University Road', 'SRID=4326;POINT(71.4937 34.0062)', '+929192211111'),
  ('Hayatabad Medical Complex', 'Phase 4, Hayatabad', 'SRID=4326;POINT(71.4387 33.9992)', '+929192111111'),
  ('Northwest General Hospital', 'Phase 5, Hayatabad', 'SRID=4326;POINT(71.4324 33.9978)', '+929115833555'),
  ('Fatimid Foundation Peshawar', 'University Town', 'SRID=4326;POINT(71.4891 34.0048)', '+92915840000')
on conflict (name) do update set
  area = excluded.area,
  location = excluded.location,
  updated_at = pg_catalog.now();

with donor_names(full_name) as (
  values
    ('Ahmed Khan'), ('Ayesha Shah'), ('Muhammad Ali'), ('Fatima Gul'), ('Bilal Ahmad'),
    ('Zainab Noor'), ('Usman Afridi'), ('Sana Khan'), ('Hamza Yousaf'), ('Maryam Ali'),
    ('Omar Farooq'), ('Hira Shah'), ('Danish Khan'), ('Iqra Ahmad'), ('Saad Ullah'),
    ('Mariam Bibi'), ('Fahad Hussain'), ('Nadia Gul'), ('Junaid Khan'), ('Amna Yousaf'),
    ('Abdullah Shah'), ('Khadija Noor'), ('Talha Afridi'), ('Sidra Khan'), ('Waqas Ali'),
    ('Laiba Ahmad'), ('Shahzaib Khan'), ('Rida Gul'), ('Imran Yousaf'), ('Mahnoor Shah'),
    ('Kashif Ahmad'), ('Sadia Noor'), ('Asad Khan'), ('Anum Ali'), ('Faisal Afridi'),
    ('Mehwish Gul'), ('Tariq Hussain'), ('Aiman Shah'), ('Naveed Khan'), ('Eman Ahmad'),
    ('Arsalan Ali'), ('Sehrish Noor'), ('Sohail Afridi'), ('Muneeba Khan'), ('Kamil Shah'),
    ('Saba Gul'), ('Ibrahim Ahmad'), ('Nimra Ali'), ('Yasir Hussain'), ('Hafsa Noor'),
    ('Rizwan Khan'), ('Areeba Shah'), ('Zubair Ali'), ('Ruqayya Gul'), ('Samiullah Afridi'),
    ('Aqsa Noor'), ('Mujtaba Khan'), ('Kiran Ahmad'), ('Adnan Hussain'), ('Bisma Ali'),
    ('Fawad Shah'), ('Mishal Gul'), ('Noman Afridi'), ('Shanza Khan'), ('Arham Yousaf'),
    ('Rameen Noor'), ('Sajid Ali'), ('Dua Ahmad'), ('Ismail Khan'), ('Naila Shah'),
    ('Rehan Afridi'), ('Sumbal Gul'), ('Farhan Hussain'), ('Haniya Ali'), ('Adeel Khan'),
    ('Sahar Noor'), ('Kamran Shah'), ('Aqeel Ahmad'), ('Maham Yousaf'), ('Nabeel Ali')
), indexed_names as (
  select row_number() over (order by full_name)::integer as seq, full_name
  from donor_names
), areas(area, latitude, longitude) as (
  values
    ('Hayatabad', 33.994::numeric, 71.444::numeric),
    ('University Town', 33.999, 71.491),
    ('Saddar', 34.002, 71.560),
    ('Gulbahar', 34.025, 71.570),
    ('Warsak Road', 34.046, 71.523),
    ('Ring Road', 33.997, 71.535),
    ('Board Bazaar', 34.003, 71.469),
    ('Tehkal', 34.010, 71.489),
    ('Dalazak Road', 34.020, 71.602),
    ('Charsadda Road', 34.037, 71.544)
), indexed_areas as (
  select
    areas.*,
    row_number() over (order by areas.area)::integer - 1 as area_seq
  from areas
), generated as (
  select
    indexed_names.seq,
    indexed_names.full_name,
    indexed_areas.area,
    indexed_areas.latitude + (((indexed_names.seq % 7) - 3) * 0.0015) as latitude,
    indexed_areas.longitude + (((indexed_names.seq % 5) - 2) * 0.0015) as longitude
  from indexed_names
  join indexed_areas on indexed_areas.area_seq = (indexed_names.seq - 1) % 10
)
insert into public.donors (
  full_name, phone, blood_group, date_of_birth, weight_kg, area, location,
  last_donation_at, is_available, reliability, total_donations, preferred_language
)
select
  g.full_name,
  '+92300000' || pg_catalog.lpad(g.seq::text, 4, '0'),
  case
    when g.seq % 100 < 40 then 'B+'::public.blood_group
    when g.seq % 100 < 68 then 'O+'::public.blood_group
    when g.seq % 100 < 82 then 'A+'::public.blood_group
    when g.seq % 100 < 91 then 'AB+'::public.blood_group
    when g.seq % 100 < 95 then 'B-'::public.blood_group
    when g.seq % 100 < 98 then 'O-'::public.blood_group
    when g.seq % 100 < 99 then 'A-'::public.blood_group
    else 'AB-'::public.blood_group
  end,
  (current_date - ((20 + g.seq % 35) * 365 + (g.seq * 37 % 365)))::date,
  (47 + (g.seq * 13 % 44))::numeric,
  g.area,
  extensions.st_setsrid(extensions.st_makepoint(g.longitude, g.latitude), 4326)::extensions.geography,
  case
    when g.seq % 7 = 0 then null
    when g.seq % 7 = 1 then pg_catalog.now() - interval '30 days'
    when g.seq % 7 = 2 then pg_catalog.now() - interval '91 days'
    else pg_catalog.now() - pg_catalog.make_interval(days => 100 + (g.seq % 260))
  end,
  g.seq % 9 <> 0,
  (0.35 + (g.seq % 60)::numeric / 100)::numeric(4,3),
  g.seq % 5,
  case when g.seq % 4 = 0 then 'ur' else 'en' end
from generated g
on conflict (phone) do update set
  full_name = excluded.full_name,
  blood_group = excluded.blood_group,
  area = excluded.area,
  location = excluded.location,
  updated_at = pg_catalog.now();

insert into public.patients (
  full_name, blood_group, condition, hospital_id, transfusion_interval_days,
  units_per_transfusion, next_transfusion_at, guardian_name, guardian_phone
)
select patient.full_name, patient.blood_group::public.blood_group, 'thalassemia',
       hospital.id, patient.interval_days, patient.units, pg_catalog.now() + patient.days_ahead * interval '1 day',
       patient.guardian, patient.guardian_phone
from (values
  ('Hassan Ali', 'B+', 'Lady Reading Hospital', 21, 2, 14, 'Ali Raza', '+923000009001'),
  ('Minal Shah', 'O+', 'Hayatabad Medical Complex', 28, 2, 18, 'Nadia Shah', '+923000009002'),
  ('Rayan Khan', 'A+', 'Khyber Teaching Hospital', 21, 1, 21, 'Usman Khan', '+923000009003'),
  ('Areej Noor', 'B-', 'Fatimid Foundation Peshawar', 28, 2, 25, 'Shazia Noor', '+923000009004'),
  ('Zoya Afridi', 'AB+', 'Northwest General Hospital', 21, 1, 30, 'Kamal Afridi', '+923000009005'),
  ('Ibrahim Gul', 'O-', 'Fatimid Foundation Peshawar', 28, 2, 34, 'Sadia Gul', '+923000009006')
) as patient(full_name, blood_group, hospital_name, interval_days, units, days_ahead, guardian, guardian_phone)
join public.hospitals hospital on hospital.name = patient.hospital_name
where not exists (select 1 from public.patients existing where existing.full_name = patient.full_name and existing.hospital_id = hospital.id);

update public.settings
set demo_mode = true, auto_simulate_replies = false, accept_probability = 0.4
where id = 1;

insert into public.blood_requests (
  hospital_id, blood_group, units_needed, urgency, needed_by,
  status, parsed_by, raw_text, current_wave, current_radius_km, wave_deadline
)
select hospital.id, 'B+'::public.blood_group, 2, 'urgent',
       pg_catalog.now() + interval '18 hours', 'outreach', 'rules',
       'B+ blood chahiye, Lady Reading Hospital, kal subah, 2 bottles',
       1, 5, pg_catalog.now() + interval '45 seconds'
from public.hospitals hospital
where hospital.name = 'Lady Reading Hospital'
returning id;

do $$
declare
  v_request uuid;
  v_donor record;
  v_token text;
  v_lrh uuid;
  v_kth uuid;
begin
  select id into v_lrh from public.hospitals where name = 'Lady Reading Hospital';
  select id into v_kth from public.hospitals where name = 'Khyber Teaching Hospital';
  select id into v_request from public.blood_requests
  where raw_text = 'B+ blood chahiye, Lady Reading Hospital, kal subah, 2 bottles'
  order by created_at desc limit 1;
  for v_donor in
    select d.* from public.donors d
    where d.blood_group in ('B+'::public.blood_group, 'O+'::public.blood_group, 'B-'::public.blood_group, 'O-'::public.blood_group)
      and d.is_available and not d.paused and d.weight_kg >= 50
      and (d.last_donation_at is null or d.last_donation_at <= pg_catalog.now() - interval '90 days')
    order by d.reliability desc, d.id
    limit 3
  loop
    v_token := pg_catalog.encode(extensions.gen_random_bytes(24), 'hex');
    insert into public.outreach (
      request_id, donor_id, wave, status, score, reason, response_token, token_expires_at
    ) values (
      v_request, v_donor.id, 1, 'sent', 84,
      'Compatible group; approximately nearby; donor has strong recent reliability.',
      v_token, pg_catalog.now() + interval '24 hours'
    );
    insert into public.messages (donor_id, request_id, body, language, status, sent_at)
    values (
      v_donor.id, v_request,
      pg_catalog.format('Assalam o Alaikum %s, B+ blood is needed at Lady Reading Hospital. Can you donate? Reply here: http://localhost:3000/r/%s',
        pg_catalog.split_part(v_donor.full_name, ' ', 1), v_token),
      v_donor.preferred_language, 'sent', pg_catalog.now()
    );
  end loop;
  insert into public.agent_events (request_id, type, title, detail, metadata)
  values (
    v_request, 'seeded_request', 'Demo request is coordinating',
    'A seeded B+ request has an active first outreach wave in the simulator.',
    pg_catalog.jsonb_build_object('wave', 1, 'radius_km', 5)
  );
  insert into public.blood_requests (
    hospital_id, blood_group, units_needed, urgency, needed_by, status, parsed_by, raw_text
  ) values (
    v_kth, 'O+'::public.blood_group, 1, 'scheduled', pg_catalog.now() + interval '5 days',
    'needs_human', 'form', 'O+ request at Khyber Teaching Hospital — seeded human follow-up example'
  ) returning id into v_request;
  insert into public.agent_events (request_id, type, title, detail)
  values (
    v_request, 'needs_human', 'Human follow-up needed',
    'All donor tiers were exhausted in this seeded sample. A coordinator can continue manually.'
  );
end;
$$;

select public.plan_rotation(patient.id, 120)
from public.patients patient;
