-- ICP Kit · class teacher sharing (code + PIN, no account for the class teacher)
-- Run once in your Supabase project: Dashboard → SQL Editor → paste → Run.
-- Needs Supabase Auth for the inclusive education (SEN) teacher. The class teacher never signs in.
--
-- How it is kept safe
--   * All data sits in the private schema "icpkit_private" with Row Level Security on and no policies,
--     so nobody can read the tables directly with the public key.
--   * Every action goes through the functions below, which check the signed-in teacher (auth.uid())
--     or the class teacher's short-lived session token.
--   * Codes are random (10 characters) and stored only as SHA-256; PINs are stored only as bcrypt hashes.
--   * 5 wrong PINs lock a code for 15 minutes; 20 failed tries from one IP in 15 minutes are blocked.
--   * Sessions last 12 hours at most; codes expire (1–180 days) and can be removed at once.
--   * A class teacher sees only the one student's ICP, only their own goals (part 7), and only the
--     present level of their subject if a subject was set. Everything they send waits for approval
--     (signatures are added straight to ICP team participants by the app).
--   * Every open, wrong PIN, lock, submission, review and removal is written to a log.

create extension if not exists pgcrypto with schema extensions;
create schema if not exists icpkit_private;
revoke all on schema icpkit_private from public, anon, authenticated;

create table if not exists icpkit_private.icps (
  owner uuid not null references auth.users(id) on delete cascade,
  student_id text not null,
  student_name text,
  grade text,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (owner, student_id)
);
create table if not exists icpkit_private.shares (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users(id) on delete cascade,
  student_id text not null,
  student_name text,
  teacher_label text,
  subject text,
  code_hash text not null unique,
  pin_hash text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  last_used_at timestamptz,
  uses integer not null default 0,
  fail_count integer not null default 0,
  locked_until timestamptz
);
create table if not exists icpkit_private.sessions (
  token_hash text primary key,
  share_id uuid not null references icpkit_private.shares(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create table if not exists icpkit_private.items (
  id bigserial primary key,
  share_id uuid not null references icpkit_private.shares(id) on delete cascade,
  owner uuid not null,
  student_id text not null,
  kind text not null,
  author text,
  payload jsonb not null,
  status text not null default 'new',
  review_note text,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
create table if not exists icpkit_private.log (
  id bigserial primary key,
  share_id uuid references icpkit_private.shares(id) on delete cascade,
  owner uuid,
  at timestamptz not null default now(),
  event text not null,
  detail text
);
create table if not exists icpkit_private.attempts (ip text not null, at timestamptz not null default now());
create index if not exists icpkit_items_owner on icpkit_private.items (owner, student_id, created_at desc);
create index if not exists icpkit_shares_owner on icpkit_private.shares (owner, student_id);
create index if not exists icpkit_attempts_ip on icpkit_private.attempts (ip, at);
alter table icpkit_private.icps enable row level security;
alter table icpkit_private.shares enable row level security;
alter table icpkit_private.sessions enable row level security;
alter table icpkit_private.items enable row level security;
alter table icpkit_private.log enable row level security;
alter table icpkit_private.attempts enable row level security;

-- helpers --------------------------------------------------------------------------------------------
create or replace function icpkit_private.sha(t text) returns text language sql immutable set search_path to ''
as $$ select encode(extensions.digest(convert_to(t, 'UTF8'), 'sha256'), 'hex') $$;

create or replace function icpkit_private.rand_code(n integer) returns text language plpgsql set search_path to '' as $$
declare a text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; b bytea := extensions.gen_random_bytes(n); s text := ''; i integer;
begin for i in 0..n - 1 loop s := s || substr(a, (get_byte(b, i) % 32) + 1, 1); end loop; return s; end $$;

create or replace function icpkit_private.norm_code(c text) returns text language sql immutable set search_path to ''
as $$ select upper(regexp_replace(coalesce(c, ''), '[^A-Za-z0-9]', '', 'g')) $$;

create or replace function icpkit_private.req_ip() returns text language plpgsql stable set search_path to '' as $$
declare h text := nullif(current_setting('request.headers', true), ''); ip text;
begin
  if h is null then return 'unknown'; end if;
  begin ip := split_part(coalesce(h::json->>'x-forwarded-for', h::json->>'cf-connecting-ip', ''), ',', 1); exception when others then ip := ''; end;
  return coalesce(nullif(trim(ip), ''), 'unknown');
end $$;

-- Change this if only paying teachers may share (for example, check your subscriptions table).
create or replace function icpkit_private.can_share(uid uuid) returns boolean language sql stable set search_path to ''
as $$ select uid is not null and exists (select 1 from auth.users u join public.gems_staff g on g.email = lower(u.email) where u.id = uid) $$;

create or replace function icpkit_private.subj_idx(subject text) returns integer language sql immutable set search_path to '' as $$
  select case subject when 'English' then 0 when 'Dhivehi' then 1 when 'Mathematics' then 2 when 'Islam' then 3 when 'Quran' then 4 when 'Others' then 5 else null end $$;

-- 1. the inclusive education teacher keeps a copy of each shared ICP in the cloud ---------------------
create or replace function icpkit_private.icp_put(student_id text, student_name text, grade text, data jsonb) returns boolean
language plpgsql security definer set search_path to '' as $$
#variable_conflict use_column
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Please sign in again.'; end if;
  if coalesce(student_id, '') = '' or jsonb_typeof(data) <> 'object' then raise exception 'Missing ICP.'; end if;
  if octet_length(data::text) > 3000000 then raise exception 'This ICP is too large.'; end if;
  insert into icpkit_private.icps as i (owner, student_id, student_name, grade, data, updated_at)
  values (uid, icp_put.student_id, left(icp_put.student_name, 120), left(icp_put.grade, 40), icp_put.data, now())
  on conflict (owner, student_id) do update set student_name = excluded.student_name, grade = excluded.grade, data = excluded.data, updated_at = now();
  return true;
end $$;

-- 2. make a code + PIN for one student and one class teacher ------------------------------------------
create or replace function icpkit_private.share_create(student_id text, student_name text, teacher_label text, subject text default null, days integer default 30, pin text default null)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare uid uuid := auth.uid(); c text; p text; sid uuid; exp timestamptz; n integer; sj text := nullif(trim(coalesce(subject, '')), '');
begin
  if uid is null then raise exception 'Please sign in again.'; end if;
  if not icpkit_private.can_share(uid) then raise exception 'Sharing is not available on your plan.'; end if;
  if coalesce(student_id, '') = '' then raise exception 'Choose a student.'; end if;
  if sj is not null and length(sj) > 40 then raise exception 'Subject name is too long.'; end if;
  if not exists (select 1 from icpkit_private.icps i where i.owner = uid and i.student_id = share_create.student_id) then
    raise exception 'Save this ICP to the cloud first.'; end if;
  select count(*) into n from icpkit_private.shares s where s.owner = uid and s.student_id = share_create.student_id and s.revoked_at is null and s.expires_at > now();
  if n >= 8 then raise exception 'This student already has 8 active codes. Remove one first.'; end if;
  if pin is not null and pin <> '' then
    if pin !~ '^[0-9]{4,8}$' then raise exception 'The PIN must be 4 to 8 numbers.'; end if; p := pin;
  else p := lpad((('x' || encode(extensions.gen_random_bytes(4), 'hex'))::bit(32)::bigint % 1000000)::text, 6, '0'); end if;
  c := icpkit_private.rand_code(10);
  exp := now() + make_interval(days => greatest(1, least(coalesce(days, 30), 180)));
  insert into icpkit_private.shares (owner, student_id, student_name, teacher_label, subject, code_hash, pin_hash, expires_at)
  values (uid, share_create.student_id, left(student_name, 120), left(teacher_label, 120), sj, icpkit_private.sha(c), extensions.crypt(p, extensions.gen_salt('bf', 8)), exp)
  returning id into sid;
  insert into icpkit_private.log (share_id, owner, event, detail) values (sid, uid, 'created', coalesce(teacher_label, '') || coalesce(' · ' || sj, ''));
  return jsonb_build_object('id', sid, 'code', substr(c, 1, 5) || '-' || substr(c, 6, 5), 'pin', p, 'expires_at', exp);
end $$;

create or replace function icpkit_private.share_list(student_id text default null) returns jsonb
language plpgsql stable security definer set search_path to '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Please sign in again.'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'student_id', s.student_id, 'student_name', s.student_name, 'teacher_label', s.teacher_label, 'subject', s.subject,
      'created_at', s.created_at, 'expires_at', s.expires_at, 'revoked_at', s.revoked_at, 'last_used_at', s.last_used_at, 'uses', s.uses,
      'status', case when s.revoked_at is not null then 'revoked' when s.expires_at <= now() then 'expired' when s.locked_until > now() then 'locked' else 'active' end,
      'new_items', (select count(*) from icpkit_private.items i where i.share_id = s.id and i.status = 'new')) order by s.created_at desc)
    from icpkit_private.shares s where s.owner = uid and (share_list.student_id is null or s.student_id = share_list.student_id)), '[]'::jsonb);
end $$;

create or replace function icpkit_private.share_revoke(share_id uuid) returns boolean
language plpgsql security definer set search_path to '' as $$
declare uid uuid := auth.uid();
begin
  update icpkit_private.shares s set revoked_at = coalesce(s.revoked_at, now()) where s.id = share_revoke.share_id and s.owner = uid;
  if not found then raise exception 'Not found.'; end if;
  delete from icpkit_private.sessions x where x.share_id = share_revoke.share_id;
  insert into icpkit_private.log (share_id, owner, event) values (share_revoke.share_id, uid, 'removed');
  return true;
end $$;

create or replace function icpkit_private.share_items(student_id text default null) returns jsonb
language plpgsql stable security definer set search_path to '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Please sign in again.'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'share_id', i.share_id, 'student_id', i.student_id, 'kind', i.kind, 'author', i.author, 'payload', i.payload,
      'status', i.status, 'review_note', i.review_note, 'created_at', i.created_at, 'reviewed_at', i.reviewed_at,
      'teacher_label', (select s.teacher_label from icpkit_private.shares s where s.id = i.share_id)) order by i.created_at desc)
    from icpkit_private.items i where i.owner = uid and (share_items.student_id is null or i.student_id = share_items.student_id)), '[]'::jsonb);
end $$;

create or replace function icpkit_private.share_review(item_id bigint, status text, note text default null) returns boolean
language plpgsql security definer set search_path to '' as $$
declare uid uuid := auth.uid(); sid uuid;
begin
  if status not in ('approved', 'rejected', 'reviewed', 'new') then raise exception 'Unknown status.'; end if;
  update icpkit_private.items i set status = share_review.status, review_note = left(note, 500), reviewed_at = now() where i.id = item_id and i.owner = uid returning i.share_id into sid;
  if not found then raise exception 'Not found.'; end if;
  insert into icpkit_private.log (share_id, owner, event, detail) values (sid, uid, 'item ' || status, item_id::text);
  return true;
end $$;

create or replace function icpkit_private.share_log(share_id uuid) returns jsonb
language plpgsql stable security definer set search_path to '' as $$
declare uid uuid := auth.uid();
begin
  if not exists (select 1 from icpkit_private.shares s where s.id = share_log.share_id and s.owner = uid) then raise exception 'Not found.'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('at', l.at, 'event', l.event, 'detail', l.detail) order by l.at desc)
    from (select * from icpkit_private.log l where l.share_id = share_log.share_id order by l.at desc limit 200) l), '[]'::jsonb);
end $$;

-- 3. the class teacher: open with code + PIN, read the ICP, send updates -------------------------------
create or replace function icpkit_private.session_share(token text) returns icpkit_private.shares
language plpgsql security definer set search_path to '' as $$
declare s icpkit_private.shares;
begin
  select x.* into s from icpkit_private.sessions t join icpkit_private.shares x on x.id = t.share_id
   where t.token_hash = icpkit_private.sha(coalesce(token, '')) and t.expires_at > now() and x.revoked_at is null and x.expires_at > now();
  return s;
end $$;

create or replace function icpkit_private.payload(s icpkit_private.shares) returns jsonb
language plpgsql stable security definer set search_path to '' as $$
declare r icpkit_private.icps; icp jsonb; lb text := lower(trim(coalesce(s.teacher_label, ''))); mine jsonb; k integer := icpkit_private.subj_idx(s.subject); px jsonb; tn text;
begin
  select * into r from icpkit_private.icps i where i.owner = s.owner and i.student_id = s.student_id;
  if r.owner is null then return null; end if;
  icp := r.data;
  -- part 7: only the goals where this teacher is the responsible person
  select coalesce(jsonb_agg(o), '[]'::jsonb) into mine from jsonb_array_elements(case when jsonb_typeof(icp->'outs') = 'array' then icp->'outs' else '[]'::jsonb end) o
   where lb <> '' and lower(trim(coalesce(o->>'person', ''))) <> ''
     and (lower(trim(o->>'person')) = lb or position(lower(trim(o->>'person')) in lb) > 0 or position(lb in lower(trim(o->>'person'))) > 0);
  icp := jsonb_set(icp, '{outs}', mine);
  -- a subject teacher sees only their subject's present level
  if s.subject is not null then
    icp := jsonb_set(icp, '{pres}', case when k is not null and icp->'pres'->>(k::text) is not null then jsonb_build_object(k::text, icp->'pres'->>(k::text)) else '{}'::jsonb end);
    select coalesce(jsonb_agg(x), '[]'::jsonb) into px from jsonb_array_elements(case when jsonb_typeof(icp->'presX') = 'array' then icp->'presX' else '[]'::jsonb end) x
      where k is null and lower(trim(coalesce(x->>'n', ''))) = lower(trim(s.subject));
    icp := jsonb_set(icp, '{presX}', px);
  end if;
  icp := icp - 'goals' - 'goalPerson';
  select coalesce(u.raw_user_meta_data->>'name', u.raw_user_meta_data->>'full_name', '') into tn from auth.users u where u.id = s.owner;
  return jsonb_build_object(
    'student', jsonb_build_object('id', s.student_id, 'name', coalesce(r.student_name, s.student_name), 'grade', r.grade),
    'icp', icp, 'subject', s.subject, 'owner_name', tn, 'teacher_label', s.teacher_label, 'expires_at', s.expires_at,
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'kind', i.kind, 'author', i.author, 'payload', i.payload, 'status', i.status, 'review_note', i.review_note, 'created_at', i.created_at) order by i.created_at desc)
      from icpkit_private.items i where i.share_id = s.id), '[]'::jsonb));
end $$;

create or replace function icpkit_private.share_open(code text, pin text) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare ipa text := icpkit_private.req_ip(); c text := icpkit_private.norm_code(code); s icpkit_private.shares; tok text; exp timestamptz; p jsonb; bad constant text := 'The code or PIN is not correct.';
begin
  if random() < 0.05 then delete from icpkit_private.attempts where at < now() - interval '1 day'; delete from icpkit_private.sessions where expires_at < now(); end if;
  if (select count(*) from icpkit_private.attempts a where a.ip = ipa and a.at > now() - interval '15 minutes') >= 20 then
    return jsonb_build_object('ok', false, 'error', 'Too many tries. Please wait 15 minutes and try again.'); end if;
  if length(c) <> 10 or coalesce(pin, '') !~ '^[0-9]{4,8}$' then insert into icpkit_private.attempts (ip) values (ipa); return jsonb_build_object('ok', false, 'error', bad); end if;
  select * into s from icpkit_private.shares x where x.code_hash = icpkit_private.sha(c);
  if s.id is null then insert into icpkit_private.attempts (ip) values (ipa); return jsonb_build_object('ok', false, 'error', bad); end if;
  if s.revoked_at is not null then return jsonb_build_object('ok', false, 'error', 'This access was removed. Ask the inclusive education teacher for a new code.'); end if;
  if s.expires_at <= now() then return jsonb_build_object('ok', false, 'error', 'This code has expired. Ask the inclusive education teacher for a new code.'); end if;
  if s.locked_until > now() then return jsonb_build_object('ok', false, 'error', 'Locked after too many wrong PINs. Please try again in 15 minutes.'); end if;
  if extensions.crypt(pin, s.pin_hash) <> s.pin_hash then
    insert into icpkit_private.attempts (ip) values (ipa);
    update icpkit_private.shares x set fail_count = case when x.fail_count + 1 >= 5 then 0 else x.fail_count + 1 end,
      locked_until = case when x.fail_count + 1 >= 5 then now() + interval '15 minutes' else x.locked_until end where x.id = s.id;
    insert into icpkit_private.log (share_id, owner, event, detail) values (s.id, s.owner, case when s.fail_count + 1 >= 5 then 'locked' else 'wrong PIN' end, ipa);
    return jsonb_build_object('ok', false, 'error', case when s.fail_count + 1 >= 5 then 'Too many wrong PINs. This code is locked for 15 minutes.' else bad end);
  end if;
  if not icpkit_private.can_share(s.owner) then return jsonb_build_object('ok', false, 'error', 'Sharing is paused for this ICP.'); end if;
  p := icpkit_private.payload(s);
  if p is null then return jsonb_build_object('ok', false, 'error', 'This ICP is not available right now.'); end if;
  tok := encode(extensions.gen_random_bytes(32), 'hex'); exp := least(now() + interval '12 hours', s.expires_at);
  insert into icpkit_private.sessions (token_hash, share_id, expires_at) values (icpkit_private.sha(tok), s.id, exp);
  update icpkit_private.shares x set fail_count = 0, locked_until = null, uses = x.uses + 1, last_used_at = now() where x.id = s.id;
  insert into icpkit_private.log (share_id, owner, event, detail) values (s.id, s.owner, 'opened', ipa);
  return jsonb_build_object('ok', true, 'token', tok, 'session_expires', exp) || p;
end $$;

create or replace function icpkit_private.share_get(token text) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare s icpkit_private.shares; p jsonb;
begin
  s := icpkit_private.session_share(token);
  if s.id is null then return jsonb_build_object('ok', false, 'expired', true, 'error', 'Your access has ended. Enter the code and PIN again.'); end if;
  p := icpkit_private.payload(s);
  if p is null then return jsonb_build_object('ok', false, 'error', 'This ICP is not available right now.'); end if;
  return jsonb_build_object('ok', true) || p;
end $$;

create or replace function icpkit_private.share_submit(token text, kind text, author text, payload jsonb) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare s icpkit_private.shares; n integer; iid bigint; lim integer; k integer; bad text := 'You can only fill your own subject.';
begin
  s := icpkit_private.session_share(token);
  if s.id is null then return jsonb_build_object('ok', false, 'expired', true, 'error', 'Your access has ended. Enter the code and PIN again.'); end if;
  if kind not in ('observation', 'recommendation', 'suggest_goal', 'icp_info', 'signature') then return jsonb_build_object('ok', false, 'error', 'Unknown type.'); end if;
  lim := case when kind = 'signature' then 60000 else 12000 end;
  if jsonb_typeof(payload) <> 'object' or octet_length(payload::text) > lim then return jsonb_build_object('ok', false, 'error', 'Too long. Please shorten it.'); end if;
  if kind = 'signature' and coalesce(payload->>'sig', '') !~ '^data:image/png;base64,[A-Za-z0-9+/=]+$' then return jsonb_build_object('ok', false, 'error', 'Please sign again.'); end if;
  if kind = 'icp_info' and s.subject is not null then
    k := icpkit_private.subj_idx(s.subject);
    if exists (select 1 from jsonb_object_keys(case when jsonb_typeof(payload->'pres') = 'object' then payload->'pres' else '{}'::jsonb end) x where k is null or x <> k::text) then return jsonb_build_object('ok', false, 'error', bad); end if;
    if exists (select 1 from jsonb_object_keys(case when jsonb_typeof(payload->'presX') = 'object' then payload->'presX' else '{}'::jsonb end) x where k is not null or lower(trim(x)) <> lower(trim(s.subject))) then return jsonb_build_object('ok', false, 'error', bad); end if;
  end if;
  select count(*) into n from icpkit_private.items i where i.share_id = s.id and i.created_at > now() - interval '1 day';
  if n >= 80 then return jsonb_build_object('ok', false, 'error', 'Too many updates today. Please try again tomorrow.'); end if;
  insert into icpkit_private.items (share_id, owner, student_id, kind, author, payload) values (s.id, s.owner, s.student_id, kind, left(author, 120), payload) returning id into iid;
  insert into icpkit_private.log (share_id, owner, event, detail) values (s.id, s.owner, 'sent ' || kind, coalesce(left(author, 120), ''));
  return jsonb_build_object('ok', true, 'id', iid);
end $$;

-- public functions the app calls (through supabase.rpc / REST /rest/v1/rpc/...) ---------------------
create or replace function public.icpkit_put(student_id text, student_name text, grade text, data jsonb) returns boolean language sql security definer set search_path to '' as $$ select icpkit_private.icp_put(student_id, student_name, grade, data) $$;
create or replace function public.icpkit_share_create(student_id text, student_name text, teacher_label text, subject text default null, days integer default 30, pin text default null) returns jsonb language sql security definer set search_path to '' as $$ select icpkit_private.share_create(student_id, student_name, teacher_label, subject, days, pin) $$;
create or replace function public.icpkit_share_list(student_id text default null) returns jsonb language sql security definer set search_path to '' as $$ select icpkit_private.share_list(student_id) $$;
create or replace function public.icpkit_share_revoke(share_id uuid) returns boolean language sql security definer set search_path to '' as $$ select icpkit_private.share_revoke(share_id) $$;
create or replace function public.icpkit_share_items(student_id text default null) returns jsonb language sql security definer set search_path to '' as $$ select icpkit_private.share_items(student_id) $$;
create or replace function public.icpkit_share_review(item_id bigint, status text, note text default null) returns boolean language sql security definer set search_path to '' as $$ select icpkit_private.share_review(item_id, status, note) $$;
create or replace function public.icpkit_share_log(share_id uuid) returns jsonb language sql security definer set search_path to '' as $$ select icpkit_private.share_log(share_id) $$;
create or replace function public.icpkit_share_open(code text, pin text) returns jsonb language sql security definer set search_path to '' as $$ select icpkit_private.share_open(code, pin) $$;
create or replace function public.icpkit_share_get(token text) returns jsonb language sql security definer set search_path to '' as $$ select icpkit_private.share_get(token) $$;
create or replace function public.icpkit_share_submit(token text, kind text, author text, payload jsonb) returns jsonb language sql security definer set search_path to '' as $$ select icpkit_private.share_submit(token, kind, author, payload) $$;

revoke all on all functions in schema icpkit_private from public, anon, authenticated;
revoke all on function public.icpkit_put(text, text, text, jsonb), public.icpkit_share_create(text, text, text, text, integer, text), public.icpkit_share_list(text),
  public.icpkit_share_revoke(uuid), public.icpkit_share_items(text), public.icpkit_share_review(bigint, text, text), public.icpkit_share_log(uuid),
  public.icpkit_share_open(text, text), public.icpkit_share_get(text), public.icpkit_share_submit(text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.icpkit_put(text, text, text, jsonb), public.icpkit_share_create(text, text, text, text, integer, text), public.icpkit_share_list(text),
  public.icpkit_share_revoke(uuid), public.icpkit_share_items(text), public.icpkit_share_review(bigint, text, text), public.icpkit_share_log(uuid) to authenticated;
grant execute on function public.icpkit_share_open(text, text), public.icpkit_share_get(text), public.icpkit_share_submit(text, text, text, jsonb) to anon, authenticated;

-- 2026-12-15: let the inclusive teacher see and share an active code and PIN again, and renew them --------------
-- (applied as migration icpkit_show_code_pin_again: adds shares.code_show / shares.pin_show, stores them in share_create,
--  returns them in share_list for active codes only, and adds share_renew + public.icpkit_share_renew)
alter table icpkit_private.shares add column if not exists code_show text, add column if not exists pin_show text;

-- 2026-12-15: mainstream teachers edit the real GEMS ICP (public.gems_icps) directly -----------------------------------
-- Applied as Supabase migrations icpkit_direct_edit_gems_icp and icpkit_share_save_version_compare:
--   payload()       returns the full GEMS ICP and its version (gems_icps.updated_at)
--   share_create()  needs the ICP saved in gems_icps
--   share_save(token, data, version, author, summary) / public.icpkit_share_save:
--     saves straight into gems_icps; refuses a stale version (returns the newest ICP so the page can merge);
--     with a subject on the code, term outcomes (outs), indicators (goals, goalSubj, goalPerson) of other subjects are kept from GEMS;
--     stores a change list for the inclusive education teacher (items.kind = 'edit').

-- 2026-12-15 migration icpkit_teacher_layers:
--   shares.contrib = each mainstream teacher's own layer (only what they filled).
--   payload()/share_get show the teacher only their layer + student details (teacher_view).
--   share_save stores the layer and writes it into public.gems_icps:
--     text boxes -> block "According to <label> (<subject>):" (put_block replaces only that teacher's block)
--     outs/team/prog/supp/presX rows tagged _by = share id, replaced as theirs
--     goals with goalPerson = label replaced as theirs; info/dates/links/cats filled only when empty in GEMS

-- 2026-12-15 migration gems_icp_delete_with_code:
--   Deleting an ICP needs the delete code (only its hash is stored, in icpkit_private.settings).
--   public.gems_icp_delete(student, code) deletes the ICP and all its shares, sessions, items, log and old copies.
--   Direct DELETE on gems_icps is no longer allowed. 5 wrong codes = 15 minute wait.

-- 2026-12-15 icpkit_medical_class_teacher_section: mainstream teachers can fill part 2 again;
--   their points go under the one heading "According to the class Teacher/s:" (put_ct_lines),
--   replacing only that teacher's own earlier points. Parts 3 and 9 stay hidden/blocked.

-- 2026-12-17 migration icpkit_mainstream_part7_only:
--   Mainstream (class) teachers see the whole ICP read-only and fill only part 7:
--   Assessment criteria (crit), Procedures (proc) and Assessment method & schedule (meth) of the term outcomes of their subject.
--   teacher_view() returns the full GEMS ICP. share_save() writes only crit/proc/meth of matching outcome rows; nothing else can change.
create or replace function icpkit_private.out_key(o jsonb) returns text language sql immutable set search_path to '' as $$
  select lower(trim(coalesce(o->>'subj', ''))) || '|' || regexp_replace(lower(trim(coalesce(o->>'o1', ''))), '\s+', ' ', 'g') || '|' || regexp_replace(lower(trim(coalesce(o->>'o2', ''))), '\s+', ' ', 'g')
$$;

create or replace function icpkit_private.teacher_view(s icpkit_private.shares, g jsonb) returns jsonb
language sql stable set search_path to '' as $$
  select coalesce(g, '{}'::jsonb) || jsonb_build_object('kit', 1)
$$;

create or replace function icpkit_private.share_save(token text, data jsonb, version text, author text, summary jsonb) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare s icpkit_private.shares; g public.gems_icps; cur jsonb; m jsonb; sj text; lbl text; who text; n integer; nowv timestamptz := clock_timestamp(); outs_new jsonb; nch integer := 0;
begin
  s := icpkit_private.session_share(token);
  if s.id is null then return jsonb_build_object('ok', false, 'expired', true, 'error', 'Your access has ended. Enter the code and PIN again.'); end if;
  if not icpkit_private.can_share(s.owner) then return jsonb_build_object('ok', false, 'error', 'Sharing is paused for this ICP.'); end if;
  if jsonb_typeof(data) <> 'object' or octet_length(data::text) > 3000000 then return jsonb_build_object('ok', false, 'error', 'This ICP is too large to save.'); end if;
  select count(*) into n from icpkit_private.items i where i.share_id = s.id and i.kind = 'edit' and i.created_at > now() - interval '1 day';
  if n >= 300 then return jsonb_build_object('ok', false, 'error', 'Too many saves today. Please try again tomorrow.'); end if;
  select * into g from public.gems_icps x where x.student_id = s.student_id for update;
  if g.student_id is null then return jsonb_build_object('ok', false, 'error', 'This ICP is not available right now.'); end if;

  sj := s.subject; lbl := coalesce(nullif(trim(s.teacher_label), ''), 'Class teacher');
  who := left(coalesce(nullif(trim(author), ''), lbl), 120);
  cur := g.data;

  -- part 7 only: crit / proc / meth of the outcome rows of this teacher's subject
  select coalesce(jsonb_agg(
           case when d.d is not null and (sj is null or lower(coalesce(t.o->>'subj', '')) = lower(sj))
                then (t.o - '_auto') || coalesce((select jsonb_object_agg(e.key, to_jsonb(left(e.value, 8000))) from jsonb_each_text(d.d) e where e.key in ('crit', 'proc', 'meth')), '{}'::jsonb)
                     || jsonb_build_object('msBy', lbl)
                else t.o end order by t.ord), '[]'::jsonb)
    into outs_new
    from jsonb_array_elements(case when jsonb_typeof(cur->'outs') = 'array' then cur->'outs' else '[]'::jsonb end) with ordinality t(o, ord)
    left join lateral (select x as d from jsonb_array_elements(case when jsonb_typeof(data->'outs') = 'array' then data->'outs' else '[]'::jsonb end) x
                        where icpkit_private.out_key(x) = icpkit_private.out_key(t.o) limit 1) d on true;

  select count(*) into nch from jsonb_array_elements(outs_new) with ordinality a(o, i) join jsonb_array_elements(coalesce(cur->'outs', '[]'::jsonb)) with ordinality b(o, i) on a.i = b.i
   where coalesce(a.o->>'crit', '') <> coalesce(b.o->>'crit', '') or coalesce(a.o->>'proc', '') <> coalesce(b.o->>'proc', '') or coalesce(a.o->>'meth', '') <> coalesce(b.o->>'meth', '');
  if nch = 0 then return jsonb_build_object('ok', true, 'unchanged', true, 'version', g.updated_at, 'icp', icpkit_private.teacher_view(s, cur)); end if;

  m := jsonb_set(cur, '{outs}', outs_new) || jsonb_build_object('gemsSaved', to_char(nowv at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'), 'lastBy', who, 'lastByAt', to_char(nowv at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'));
  update public.gems_icps x set data = m, updated_at = nowv where x.student_id = s.student_id;
  insert into icpkit_private.items (share_id, owner, student_id, kind, author, payload, status)
  values (s.id, s.owner, s.student_id, 'edit', who, jsonb_build_object('added', '[]'::jsonb, 'removed', '[]'::jsonb,
    'summary', case when jsonb_typeof(summary) = 'array' then (select coalesce(jsonb_agg(left(t, 200)), '[]'::jsonb) from (select jsonb_array_elements_text(summary) t limit 40) q) else jsonb_build_array(nch || ' part 7 outcome(s) updated') end), 'new');
  insert into icpkit_private.log (share_id, owner, event, detail) values (s.id, s.owner, 'filled part 7', who);
  return jsonb_build_object('ok', true, 'version', nowv, 'icp', icpkit_private.teacher_view(s, m));
end $$;

-- 2026-12-17 migration icpkit_part7_save_teacher_name: share_save records the teacher's own name (msBy = author). One link per student for all mainstream teachers = a share with teacher_label 'All mainstream teachers', no subject, 180 days; the link carries code.PIN after '#'.

-- 2026-12-17 migration icpkit_part7_mainstream_add_outcomes: share_save takes data.subj (the teacher's subject); mainstream teachers can add outcome rows (_add) and indicator keys for their subject, edit crit/proc/meth, and remove only rows/keys they added (_by = share, msBy = their name; msGoals remembers their keys). Nothing else in the ICP can change.
