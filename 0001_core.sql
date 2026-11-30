-- AutoCare EG core schema. Run in Supabase SQL editor or `supabase db push`.
create extension if not exists pg_trgm;
create type user_role as enum ('owner','dealer_admin','supplier','workshop','admin');
create type part_condition as enum ('original','oem','aftermarket','used');
create type remind_kind as enum ('date','mileage','both');
create type booking_status as enum ('pending','confirmed','rejected','completed','cancelled');
create type notif_category as enum ('maintenance','dealer_announcement','part_availability','price_change','booking','expiry','promotion','emergency');

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  role user_role not null default 'owner',
  full_name text, phone text, lang text not null default 'ar',
  created_at timestamptz default now());

-- Vehicle catalog (admin-managed, no code changes needed)
create table brands (id serial primary key, name_en text unique not null, name_ar text, is_active bool default true);
create table models (id serial primary key, brand_id int references brands on delete cascade, name_en text not null, name_ar text, unique(brand_id,name_en));
create table trims (id serial primary key, model_id int references models on delete cascade, year int not null,
  trim_name text, engine text, engine_code text, transmission text, fuel_type text);

create table cars (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles on delete cascade,
  trim_id int references trims, brand_id int references brands, model_id int references models,
  year int, trim_name text, engine text, transmission text, fuel_type text,
  vin text, engine_code text, mileage_km int default 0, is_primary bool default false, image_url text,
  created_at timestamptz default now());

create table maintenance_items (
  id uuid primary key default gen_random_uuid(),
  car_id uuid not null references cars on delete cascade,
  item text not null check (item in ('engine_oil','oil_filter','air_filter','brake_pads','brake_discs','tires','battery','coolant','transmission_oil','timing_belt','insurance','license','inspection')),
  kind remind_kind not null,
  due_date date, due_mileage_km int, last_done_date date, last_done_km int,
  created_at timestamptz default now(),
  check ((kind='date' and due_date is not null) or (kind='mileage' and due_mileage_km is not null) or (kind='both' and due_date is not null and due_mileage_km is not null)));

create table expenses (id uuid primary key default gen_random_uuid(), car_id uuid references cars on delete cascade,
  item text, amount_egp numeric(12,2) check (amount_egp>=0), spent_on date default current_date, notes text);

-- Businesses
create table dealerships (id uuid primary key default gen_random_uuid(), owner_id uuid references profiles, name text not null,
  brand_id int references brands, city text, governorate text, address text, phone text, lat float, lng float,
  is_verified bool default false, is_demo bool default false, created_at timestamptz default now());
create table workshops (id uuid primary key default gen_random_uuid(), owner_id uuid references profiles, name text not null,
  specialties text[] default '{}', city text, governorate text, address text, phone text, lat float, lng float,
  working_hours jsonb default '{}', is_verified bool default false, is_demo bool default false, created_at timestamptz default now());
create table services (id uuid primary key default gen_random_uuid(), workshop_id uuid references workshops on delete cascade,
  dealership_id uuid references dealerships on delete cascade, name_ar text, name_en text, price_egp numeric(12,2),
  check (workshop_id is not null or dealership_id is not null));
create table sellers (id uuid primary key default gen_random_uuid(), owner_id uuid references profiles, name text not null,
  dealership_id uuid references dealerships, is_verified bool default false, is_demo bool default false);

-- Parts
create table part_categories (id serial primary key, slug text unique, name_en text, name_ar text);
create table parts (id uuid primary key default gen_random_uuid(), category_id int references part_categories,
  name_ar text, name_en text not null, oem_number text, alt_numbers text[] default '{}', manufacturer text,
  image_urls text[] default '{}', is_demo bool default false, created_at timestamptz default now());
create index parts_oem_idx on parts(oem_number);
create index parts_name_trgm on parts using gin (name_en gin_trgm_ops);
-- A row here == compatibility VERIFIED by an admin/seller with source. No row = never shown as compatible.
create table part_compatibility (part_id uuid references parts on delete cascade, trim_id int references trims on delete cascade,
  verified_by uuid references profiles, verified_at timestamptz default now(), source text, primary key(part_id,trim_id));
create table listings (id uuid primary key default gen_random_uuid(), part_id uuid not null references parts on delete cascade,
  seller_id uuid not null references sellers on delete cascade, condition part_condition not null,
  price_egp numeric(12,2) not null check (price_egp>=0), in_stock bool default true, qty int,
  updated_at timestamptz default now(), is_demo bool default false);

create table reviews (id uuid primary key default gen_random_uuid(), author_id uuid references profiles, workshop_id uuid references workshops,
  seller_id uuid references sellers, rating int check (rating between 1 and 5), body text, created_at timestamptz default now());

create table bookings (id uuid primary key default gen_random_uuid(), user_id uuid references profiles, car_id uuid references cars,
  workshop_id uuid references workshops, dealership_id uuid references dealerships, service_id uuid references services,
  starts_at timestamptz not null, status booking_status default 'pending', notes text, created_at timestamptz default now(),
  check (workshop_id is not null or dealership_id is not null));

create table verification_requests (id uuid primary key default gen_random_uuid(), user_id uuid references profiles, kind text check (kind in ('dealership','workshop','seller')),
  target_id uuid, documents text[], status text default 'pending', created_at timestamptz default now());

-- Notifications
create table device_tokens (token text primary key, user_id uuid references profiles on delete cascade, platform text, created_at timestamptz default now());
create table notification_prefs (user_id uuid references profiles on delete cascade, category notif_category, push_enabled bool default true, primary key(user_id,category));
create table notifications (id uuid primary key default gen_random_uuid(), user_id uuid references profiles on delete cascade,
  category notif_category not null, title text, body text, data jsonb, read_at timestamptz, created_at timestamptz default now());

-- Helpers
create function is_admin() returns bool language sql security definer stable set search_path=public as
$$ select exists(select 1 from profiles where id=auth.uid() and role='admin') $$;

-- New users always start as 'owner'; roles are granted only by admins.
create function handle_new_user() returns trigger language plpgsql security definer set search_path=public as
$$ begin insert into profiles(id,full_name) values (new.id, new.raw_user_meta_data->>'full_name'); return new; end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- RLS
do $$ declare t text; begin
 foreach t in array array['profiles','brands','models','trims','cars','maintenance_items','expenses','dealerships','workshops','services','sellers',
  'part_categories','parts','part_compatibility','listings','reviews','bookings','verification_requests','device_tokens','notification_prefs','notifications']
 loop execute format('alter table %I enable row level security', t); execute format('create policy admin_all on %I for all using (is_admin()) with check (is_admin())', t); end loop; end $$;

-- Public read catalog
create policy pub_read on brands for select using (true);
create policy pub_read on models for select using (true);
create policy pub_read on trims for select using (true);
create policy pub_read on part_categories for select using (true);
create policy pub_read on parts for select using (true);
create policy pub_read on part_compatibility for select using (true);
create policy pub_read on listings for select using (true);
create policy pub_read on sellers for select using (true);
create policy pub_read on dealerships for select using (true);
create policy pub_read on workshops for select using (true);
create policy pub_read on services for select using (true);
create policy pub_read on reviews for select using (true);

-- Own data
create policy own_read on profiles for select using (id=auth.uid());
create policy own_update on profiles for update using (id=auth.uid()) with check (id=auth.uid() and role=(select role from profiles where id=auth.uid()));
create policy own_cars on cars for all using (owner_id=auth.uid()) with check (owner_id=auth.uid());
create policy own_items on maintenance_items for all using (exists(select 1 from cars c where c.id=car_id and c.owner_id=auth.uid())) with check (exists(select 1 from cars c where c.id=car_id and c.owner_id=auth.uid()));
create policy own_exp on expenses for all using (exists(select 1 from cars c where c.id=car_id and c.owner_id=auth.uid())) with check (exists(select 1 from cars c where c.id=car_id and c.owner_id=auth.uid()));
create policy own_bookings on bookings for all using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy biz_bookings on bookings for select using (exists(select 1 from workshops w where w.id=workshop_id and w.owner_id=auth.uid()) or exists(select 1 from dealerships d where d.id=dealership_id and d.owner_id=auth.uid()));
create policy biz_bookings_upd on bookings for update using (exists(select 1 from workshops w where w.id=workshop_id and w.owner_id=auth.uid()) or exists(select 1 from dealerships d where d.id=dealership_id and d.owner_id=auth.uid()));
create policy own_tokens on device_tokens for all using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy own_prefs on notification_prefs for all using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy own_notifs on notifications for select using (user_id=auth.uid());
create policy own_notifs_upd on notifications for update using (user_id=auth.uid());
create policy own_reviews on reviews for insert with check (author_id=auth.uid());
create policy own_verif on verification_requests for all using (user_id=auth.uid()) with check (user_id=auth.uid());

-- Business owners manage their own records. is_verified can only be changed by admins (trigger).
create policy own_dealer on dealerships for all using (owner_id=auth.uid()) with check (owner_id=auth.uid());
create policy own_workshop on workshops for all using (owner_id=auth.uid()) with check (owner_id=auth.uid());
create policy own_seller on sellers for all using (owner_id=auth.uid()) with check (owner_id=auth.uid());
create policy own_listings on listings for all using (exists(select 1 from sellers s where s.id=seller_id and s.owner_id=auth.uid())) with check (exists(select 1 from sellers s where s.id=seller_id and s.owner_id=auth.uid()));
create policy own_services on services for all using (exists(select 1 from workshops w where w.id=workshop_id and w.owner_id=auth.uid()) or exists(select 1 from dealerships d where d.id=dealership_id and d.owner_id=auth.uid()));

create function lock_verified() returns trigger language plpgsql as
$$ begin if not is_admin() and new.is_verified is distinct from (case when tg_op='INSERT' then false else old.is_verified end) then new.is_verified := (case when tg_op='INSERT' then false else old.is_verified end); end if; return new; end $$;
create trigger lock_v1 before insert or update on dealerships for each row execute function lock_verified();
create trigger lock_v2 before insert or update on workshops for each row execute function lock_verified();
create trigger lock_v3 before insert or update on sellers for each row execute function lock_verified();

-- Compare view: offers for a part, optionally only if verified-compatible with a trim
create view part_offers as
select l.id, l.part_id, p.name_ar, p.name_en, p.oem_number, l.condition, l.price_egp, l.in_stock, l.updated_at, l.is_demo,
       s.id seller_id, s.name seller_name, s.is_verified seller_verified,
       (select round(avg(rating),1) from reviews r where r.seller_id=s.id) seller_rating
from listings l join parts p on p.id=l.part_id join sellers s on s.id=l.seller_id;
