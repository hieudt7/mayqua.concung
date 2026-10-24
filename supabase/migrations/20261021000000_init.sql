-- Kawaii Dollhouse — initial schema, RLS and atomic purchase / layout RPCs.
-- STATUS: written to the plan (§7–§8) but NOT yet executed against a Postgres/Supabase instance.
-- Review and run it on a scratch project first. Nothing in the web app calls it yet (the app is local-first).

create extension if not exists pgcrypto;

-- ───────────────────────── catalogs (public read) ─────────────────────────
create table mascot_catalog (
  id    text primary key,
  name  text not null,
  price int  not null check (price >= 0)
);

create table shop_catalog (
  id     text primary key,
  kind   text not null check (kind in ('furniture', 'mascot')),
  name   text not null,
  price  int  not null check (price >= 0),
  active boolean not null default true
);

-- Learning content is seeded from src/data/*.json. Answers are readable by design: the client gives instant feedback
-- and the same data is shipped in the bundle. Rewards never depend on the client — see learning_attempts below.
create table question_bank (
  id           text primary key,
  subject      text not null check (subject in ('math', 'vietnamese')),
  type         text not null,
  skill_id     text not null,
  difficulty   int  not null check (difficulty between 1 and 3),
  prompt       text not null,
  voice_prompt text not null,
  payload      jsonb not null,
  answer       jsonb not null,
  hints        jsonb not null default '[]',
  explanation  text not null,
  reward_coins int  not null check (reward_coins > 0)
);

-- ───────────────────────── accounts ─────────────────────────
create table profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  created_at   timestamptz not null default now()
);

create table child_profiles (
  id                 uuid primary key default gen_random_uuid(),
  parent_id          uuid not null references profiles (id) on delete cascade,
  display_name       text not null check (char_length(btrim(display_name)) between 1 and 24),
  pronunciation_hint text check (pronunciation_hint is null or char_length(pronunciation_hint) <= 24),
  active_mascot      text not null references mascot_catalog (id),
  created_at         timestamptz not null default now()
);
create index on child_profiles (parent_id);

create table child_mascots (
  child_id    uuid not null references child_profiles (id) on delete cascade,
  mascot_id   text not null references mascot_catalog (id),
  acquired_at timestamptz not null default now(),
  primary key (child_id, mascot_id)
);

create table game_settings (
  child_id    uuid primary key references child_profiles (id) on delete cascade,
  sound_on    boolean not null default true,
  mic_enabled boolean not null default false,   -- off by default for children
  ai_enabled  boolean not null default false
);

-- ───────────────────────── learning ─────────────────────────
create table learning_attempts (
  id            uuid primary key default gen_random_uuid(),
  child_id      uuid not null references child_profiles (id) on delete cascade,
  question_id   text not null references question_bank (id),
  session_id    uuid not null,
  attempts      int  not null check (attempts >= 1),
  outcome       text not null check (outcome in ('first-try', 'with-help', 'skipped')),
  coins_awarded int  not null default 0 check (coins_awarded >= 0),
  created_at    timestamptz not null default now(),
  unique (child_id, session_id, question_id)    -- idempotency: replays cannot pay twice
);
create index on learning_attempts (child_id, question_id, created_at desc);

create table skill_progress (
  child_id         uuid not null references child_profiles (id) on delete cascade,
  skill_id         text not null,
  attempts         int  not null default 0,
  first_try_correct int not null default 0,
  mastery          numeric not null default 0 check (mastery between 0 and 1),
  updated_at       timestamptz not null default now(),
  primary key (child_id, skill_id)
);

-- ───────────────────────── economy (ledger; no client writes) ─────────────────────────
create table wallets (
  child_id uuid primary key references child_profiles (id) on delete cascade,
  balance  int not null default 0 check (balance >= 0)
);

create table wallet_transactions (
  id              uuid primary key default gen_random_uuid(),
  child_id        uuid not null references child_profiles (id) on delete cascade,
  amount          int  not null,
  reason          text not null check (reason in ('learning_reward', 'purchase')),
  ref_id          text not null,
  idempotency_key text not null unique,
  created_at      timestamptz not null default now()
);
create index on wallet_transactions (child_id, created_at desc);

create table child_inventory (
  child_id    uuid not null references child_profiles (id) on delete cascade,
  item_id     text not null references shop_catalog (id),
  acquired_at timestamptz not null default now(),
  primary key (child_id, item_id)
);

-- ───────────────────────── dollhouse ─────────────────────────
create table houses (
  id             uuid primary key default gen_random_uuid(),
  child_id       uuid not null unique references child_profiles (id) on delete cascade,
  layout_version int  not null default 0,
  updated_at     timestamptz not null default now()
);

create table house_floors (
  id       uuid primary key default gen_random_uuid(),
  house_id uuid not null references houses (id) on delete cascade,
  level    int  not null check (level >= 1),
  unlocked boolean not null default false,
  unique (house_id, level)
);

create table house_rooms (
  id                 uuid primary key default gen_random_uuid(),
  floor_id           uuid not null references house_floors (id) on delete cascade,
  room_key           text not null,               -- e.g. 'room-bedroom', matches the client's RoomDefinition.id
  type               text not null check (type in ('bedroom', 'living', 'kitchen', 'bathroom', 'playroom')),
  position           jsonb not null,
  size               jsonb not null,
  wall_color_id      text not null,
  floor_material_id  text not null,
  unique (floor_id, room_key)
);

create table furniture_placements (
  instance_id      uuid primary key,
  house_id         uuid not null references houses (id) on delete cascade,
  room_key         text not null,
  furniture_id     text not null references shop_catalog (id),
  position         jsonb not null,                -- room-local [x, y, z]
  rotation_y       double precision not null,
  color_variant_id text not null,
  support_id       uuid references furniture_placements (instance_id) on delete cascade
);
create index on furniture_placements (house_id);

-- ───────────────────────── RLS helpers ─────────────────────────
-- A client-supplied child id proves nothing: every policy and RPC checks the parent through auth.uid().
create function owns_child(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from child_profiles c where c.id = cid and c.parent_id = auth.uid());
$$;

create function owns_house(hid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from houses h join child_profiles c on c.id = h.child_id where h.id = hid and c.parent_id = auth.uid());
$$;

alter table mascot_catalog        enable row level security;
alter table shop_catalog          enable row level security;
alter table question_bank         enable row level security;
alter table profiles              enable row level security;
alter table child_profiles        enable row level security;
alter table child_mascots         enable row level security;
alter table game_settings         enable row level security;
alter table learning_attempts     enable row level security;
alter table skill_progress        enable row level security;
alter table wallets               enable row level security;
alter table wallet_transactions   enable row level security;
alter table child_inventory       enable row level security;
alter table houses                enable row level security;
alter table house_floors          enable row level security;
alter table house_rooms           enable row level security;
alter table furniture_placements  enable row level security;

-- public catalogs: read only
create policy "catalog read" on mascot_catalog for select using (true);
create policy "catalog read" on shop_catalog   for select using (active);
create policy "catalog read" on question_bank  for select using (true);

-- parent account
create policy "own profile read"   on profiles for select using (id = auth.uid());
create policy "own profile insert" on profiles for insert with check (id = auth.uid());
create policy "own profile update" on profiles for update using (id = auth.uid()) with check (id = auth.uid());

-- child profiles: parent manages their own children only
create policy "children read"   on child_profiles for select using (parent_id = auth.uid());
create policy "children insert" on child_profiles for insert with check (parent_id = auth.uid());
create policy "children update" on child_profiles for update using (parent_id = auth.uid())
  with check (parent_id = auth.uid() and exists (select 1 from child_mascots m where m.child_id = id and m.mascot_id = active_mascot));
create policy "children delete" on child_profiles for delete using (parent_id = auth.uid());

-- settings: parent read/write
create policy "settings rw" on game_settings for all using (owns_child(child_id)) with check (owns_child(child_id));

-- read-only for clients (writes happen only through SECURITY DEFINER functions / Edge Functions with the service role)
create policy "mascots read"   on child_mascots       for select using (owns_child(child_id));
create policy "attempts read"  on learning_attempts   for select using (owns_child(child_id));
create policy "progress read"  on skill_progress      for select using (owns_child(child_id));
create policy "wallet read"    on wallets             for select using (owns_child(child_id));
create policy "ledger read"    on wallet_transactions for select using (owns_child(child_id));
create policy "inventory read" on child_inventory     for select using (owns_child(child_id));
create policy "house read"     on houses              for select using (owns_child(child_id));
create policy "floors read"    on house_floors        for select using (owns_house(house_id));
create policy "rooms read"     on house_rooms         for select using (exists (select 1 from house_floors f where f.id = floor_id and owns_house(f.house_id)));
create policy "placements read" on furniture_placements for select using (owns_house(house_id));
-- No insert/update/delete policies on the tables above: clients cannot touch balances, ledger, inventory or layouts directly.

-- ───────────────────────── new child bootstrap ─────────────────────────
create function bootstrap_child() returns trigger
language plpgsql security definer set search_path = public as $$
declare hid uuid; fid uuid;
begin
  insert into child_mascots (child_id, mascot_id) values (new.id, new.active_mascot);
  insert into wallets (child_id) values (new.id);
  insert into game_settings (child_id) values (new.id);
  insert into child_inventory (child_id, item_id)
    select new.id, id from shop_catalog where id in ('bed', 'desk', 'chair') and active;
  insert into child_inventory (child_id, item_id)
    select new.id, id from shop_catalog where id = new.active_mascot and kind = 'mascot';
  insert into houses (child_id) values (new.id) returning id into hid;
  insert into house_floors (house_id, level, unlocked) values (hid, 1, true) returning id into fid;
  insert into house_floors (house_id, level, unlocked) values (hid, 2, false);
  insert into house_rooms (floor_id, room_key, type, position, size, wall_color_id, floor_material_id) values
    (fid, 'room-bedroom',  'bedroom',  '[-2,0,-2]', '[4,4]', 'w-pink',  'f-wood'),
    (fid, 'room-living',   'living',   '[2,0,-2]',  '[4,4]', 'w-cream', 'f-wood'),
    (fid, 'room-kitchen',  'kitchen',  '[-2,0,2]',  '[4,4]', 'w-mint',  'f-wood'),
    (fid, 'room-playroom', 'playroom', '[2,0,2]',   '[4,4]', 'w-sky',   'f-rug');
  return new;
end $$;
create trigger child_bootstrap after insert on child_profiles for each row execute function bootstrap_child();

-- ───────────────────────── atomic purchase ─────────────────────────
create function shop_purchase(p_child uuid, p_item text, p_key text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare it shop_catalog; bal int;
begin
  if not owns_child(p_child) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_key is null or char_length(p_key) < 8 then raise exception 'invalid_idempotency_key'; end if;

  -- replay of the same key: report the previous result, change nothing
  if exists (select 1 from wallet_transactions where idempotency_key = p_key and child_id = p_child) then
    select balance into bal from wallets where child_id = p_child;
    return jsonb_build_object('ok', true, 'duplicate', true, 'balance', bal);
  end if;

  select * into it from shop_catalog where id = p_item and active;
  if not found then return jsonb_build_object('ok', false, 'error', 'unknown_item'); end if;
  if exists (select 1 from child_inventory where child_id = p_child and item_id = p_item) then
    return jsonb_build_object('ok', false, 'error', 'already_owned');
  end if;

  select balance into bal from wallets where child_id = p_child for update;   -- serialises concurrent purchases
  if bal < it.price then return jsonb_build_object('ok', false, 'error', 'insufficient_funds'); end if;

  update wallets set balance = balance - it.price where child_id = p_child;
  insert into wallet_transactions (child_id, amount, reason, ref_id, idempotency_key) values (p_child, -it.price, 'purchase', it.id, p_key);
  insert into child_inventory (child_id, item_id) values (p_child, it.id);
  if it.kind = 'mascot' then insert into child_mascots (child_id, mascot_id) values (p_child, it.id) on conflict do nothing; end if;
  return jsonb_build_object('ok', true, 'balance', bal - it.price);
end $$;

-- ───────────────────────── layout save with optimistic concurrency ─────────────────────────
-- p_placements: [{instanceId, furnitureId, roomKey, position:[x,y,z], rotationY, colorVariantId, supportId?}, ...]
create function save_house_layout(p_child uuid, p_base_version int, p_placements jsonb, p_room_styles jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare h houses; r record;
begin
  if not owns_child(p_child) then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into h from houses where child_id = p_child for update;
  if h.layout_version <> p_base_version then
    return jsonb_build_object('ok', false, 'error', 'version_conflict', 'layoutVersion', h.layout_version);
  end if;
  -- only owned items may be placed
  if exists (
    select 1 from jsonb_array_elements(p_placements) e
    where not exists (select 1 from child_inventory i where i.child_id = p_child and i.item_id = e->>'furnitureId')
  ) then
    return jsonb_build_object('ok', false, 'error', 'item_not_owned');
  end if;

  delete from furniture_placements where house_id = h.id;
  -- insert supports first so the self-reference is satisfied
  insert into furniture_placements (instance_id, house_id, room_key, furniture_id, position, rotation_y, color_variant_id, support_id)
  select (e->>'instanceId')::uuid, h.id, e->>'roomKey', e->>'furnitureId', e->'position', (e->>'rotationY')::double precision, e->>'colorVariantId', null
  from jsonb_array_elements(p_placements) e;
  update furniture_placements p set support_id = (e->>'supportId')::uuid
  from jsonb_array_elements(p_placements) e
  where p.instance_id = (e->>'instanceId')::uuid and e ? 'supportId' and e->>'supportId' is not null;

  for r in select key as room_key, value as v from jsonb_each(coalesce(p_room_styles, '{}'::jsonb)) loop
    update house_rooms set wall_color_id = r.v->>'wallColorId', floor_material_id = r.v->>'floorMaterialId'
    where room_key = r.room_key and floor_id in (select id from house_floors where house_id = h.id);
  end loop;

  update houses set layout_version = layout_version + 1, updated_at = now() where id = h.id;
  return jsonb_build_object('ok', true, 'layoutVersion', h.layout_version + 1);
end $$;

-- Only signed-in users may call the RPCs.
revoke all on function shop_purchase(uuid, text, text) from public, anon;
revoke all on function save_house_layout(uuid, int, jsonb, jsonb) from public, anon;
grant execute on function shop_purchase(uuid, text, text) to authenticated;
grant execute on function save_house_layout(uuid, int, jsonb, jsonb) to authenticated;

-- Seed catalogs (ids match src/features/shop/catalog.ts)
insert into mascot_catalog (id, name, price) values ('bunny', 'Bạn Thỏ', 50), ('cat', 'Bạn Mèo', 50);
insert into shop_catalog (id, kind, name, price) values
  ('bed', 'furniture', 'Giường', 0), ('desk', 'furniture', 'Bàn học', 0), ('chair', 'furniture', 'Ghế', 0),
  ('wardrobe', 'furniture', 'Tủ quần áo', 15), ('lamp', 'furniture', 'Đèn bàn', 10),
  ('bunny', 'mascot', 'Bạn Thỏ', 50), ('cat', 'mascot', 'Bạn Mèo', 50);
