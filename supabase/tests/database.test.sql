begin;
set search_path = public, extensions;
select plan(21);

select is(public.compatible_groups('O-'::public.blood_group)::text, '{O-}', 'O- receives only O-');
select is(public.compatible_groups('O+'::public.blood_group)::text, '{O+,O-}', 'O+ receives O+ and O-');
select is(public.compatible_groups('A-'::public.blood_group)::text, '{A-,O-}', 'A- receives A- and O-');
select is(public.compatible_groups('A+'::public.blood_group)::text, '{A+,A-,O+,O-}', 'A+ receives the compatible groups');
select is(public.compatible_groups('B-'::public.blood_group)::text, '{B-,O-}', 'B- receives B- and O-');
select is(public.compatible_groups('B+'::public.blood_group)::text, '{B+,B-,O+,O-}', 'B+ receives the compatible groups');
select is(public.compatible_groups('AB-'::public.blood_group)::text, '{AB-,A-,B-,O-}', 'AB- receives the compatible groups');
select is(public.compatible_groups('AB+'::public.blood_group)::text, '{AB+,AB-,A+,A-,B+,B-,O+,O-}', 'AB+ is the universal recipient');

select ok(not has_table_privilege('anon', 'public.donors', 'select'), 'anon cannot select the donors table');
select ok(not has_table_privilege('anon', 'public.blood_requests', 'select'), 'anon cannot select blood requests');
select ok(has_function_privilege('anon', 'public.respond_to_outreach(text,text)', 'execute'), 'anon can respond using a token');
select ok(has_function_privilege('anon', 'public.get_outreach_by_token(text)', 'execute'), 'anon can read minimum token details');
select ok(not has_function_privilege('anon', 'public.agent_tick()', 'execute'), 'anon cannot run the agent');

create temporary table test_context (
  request_id uuid,
  token text,
  escalation_request_id uuid,
  contacted_donor_id uuid,
  eligible_donor_id uuid
) on commit drop;

do $$
declare
  v_hospital uuid;
  v_donor uuid;
  v_eligible_donor uuid;
  v_request uuid;
  v_escalation_request uuid;
  v_token text := repeat('a', 48);
begin
  insert into public.hospitals (name, area, location)
  values ('pgTAP Test Hospital', 'Test Area', 'SRID=4326;POINT(71.5715 34.0089)')
  returning id into v_hospital;
  insert into public.donors (
    full_name, phone, blood_group, date_of_birth, weight_kg, area, location,
    last_donation_at, is_available, reliability
  ) values (
    'Test Donor', '+923000009991', 'O-', current_date - interval '30 years', 65, 'Test Area',
    'SRID=4326;POINT(71.5715 34.0089)', null, true, 0.8
  ) returning id into v_donor;
  insert into public.donors (
    full_name, phone, blood_group, date_of_birth, weight_kg, area, location,
    last_donation_at, is_available, reliability
  ) values (
    'Escalation Donor', '+923000009992', 'B-', current_date - interval '30 years', 65, 'Test Area',
    'SRID=4326;POINT(71.5715 34.0089)', null, true, 0.8
  ) returning id into v_eligible_donor;
  insert into public.blood_requests (
    hospital_id, blood_group, units_needed, urgency, needed_by, status, parsed_by
  ) values (v_hospital, 'B-'::public.blood_group, 1, 'critical', pg_catalog.now() + interval '4 hours', 'outreach', 'form')
  returning id into v_request;
  insert into public.outreach (
    request_id, donor_id, wave, status, score, reason, response_token, token_expires_at
  ) values (
    v_request, v_donor, 1, 'sent', 80, 'Compatible test donor', v_token, pg_catalog.now() + interval '1 hour'
  );
  insert into public.blood_requests (
    hospital_id, blood_group, units_needed, urgency, needed_by, status,
    parsed_by, current_wave, current_radius_km, wave_deadline
  ) values (
    v_hospital, 'B-'::public.blood_group, 1, 'critical',
    pg_catalog.now() + interval '4 hours', 'outreach', 'form', 1, 5,
    pg_catalog.now() - interval '1 minute'
  ) returning id into v_escalation_request;
  insert into public.outreach (
    request_id, donor_id, wave, status, score, reason, response_token, token_expires_at
  ) values (
    v_escalation_request, v_donor, 1, 'sent', 80, 'Initial test wave',
    repeat('b', 48), pg_catalog.now() + interval '1 hour'
  );
  insert into public.messages (donor_id, request_id, channel, body, language, status, sent_at)
  values (v_donor, v_escalation_request, 'simulator', 'Initial test wave', 'en', 'sent', pg_catalog.now());
  insert into pg_temp.test_context (
    request_id, token, escalation_request_id, contacted_donor_id, eligible_donor_id
  ) values (v_request, v_token, v_escalation_request, v_donor, v_eligible_donor);
end;
$$;

select ok(exists (
  select 1 from public.rank_donors((select request_id from pg_temp.test_context), 5, 100)
  where donor_id = (select eligible_donor_id from pg_temp.test_context)
), 'rank_donors includes a nearby compatible, eligible donor');
select ok(not exists (
  select 1 from public.rank_donors((select request_id from pg_temp.test_context), 5, 100)
  where donor_id = (select contacted_donor_id from pg_temp.test_context)
), 'rank_donors excludes donors already contacted for this request');
select is(public.respond_to_outreach((select token from pg_temp.test_context), 'accept') ->> 'state', 'confirmed', 'first acceptance confirms the one-unit request');
select is(public.respond_to_outreach((select token from pg_temp.test_context), 'accept') ->> 'state', 'filled', 'second click returns current request state');
select is((select count(*)::integer from public.outreach
  where request_id = (select request_id from pg_temp.test_context)
    and status in ('accepted', 'donated')), 1, 'repeated response does not double count units');
select ok(public.agent_tick() >= 1, 'agent tick processes at least one expired wave');
select is((select current_wave from public.blood_requests
  where id = (select escalation_request_id from pg_temp.test_context)), 2, 'timed-out request advances to wave two');
select is((select current_radius_km from public.blood_requests
  where id = (select escalation_request_id from pg_temp.test_context)), 10::numeric, 'wave two expands the radius from 5 km to 10 km');

select * from finish();
rollback;
