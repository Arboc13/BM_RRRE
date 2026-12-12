-- Offline Club (OC50): the hamster shop. Cosmetic only, paid with the points from OC49.
--
--   hamster_items          the catalog: furs, clothes, hats, glasses, things for the neck, the back,
--                          the paw and the feet; three of them are earned offline, never bought
--   hamster_outfits        what each hamster wears, one item per slot; everyone signed in sees it
--   point_events           + reason 'shop_purchase' (negative amount, ref = item id, once per item)
--   hamster_shop           view: the catalog with owned / worn for the signed-in user
--   buy_hamster_item()     pays and puts the item on; refuses earned items, double buys, and
--                          spending more than the balance
--   set_hamster_item()     puts an owned item on, or takes a slot off (null)
--
-- Item ids must match web/lib/shop/catalog.ts. The art is cut from the team's skin sheet
-- (web/public/brand/hamster, placed by web/lib/shop/art.ts).
-- Model: app/demo2/Shop.tsx and lib/demo2/hamster.ts (OC29).

-- ---------------------------------------------------------------------------
-- hamster_items
-- ---------------------------------------------------------------------------
create table public.hamster_items (
  id     text primary key check (id ~ '^[a-z0-9-]{1,40}$'),
  slot   text not null check (slot in ('fur', 'body', 'hat', 'eyes', 'neck', 'back', 'hand', 'ears', 'feet')),
  name   text not null check (char_length(name) between 1 and 60),
  price  integer not null check (price >= 0),
  -- Earned, not bought (see private.owns_hamster_item):
  --   first_outing  a verified activity     met_5    5 people met for the first time
  --   weeks_4       4 weeks with an outing
  unlock text check (unlock in ('first_outing', 'met_5', 'weeks_4')),
  sort   smallint not null default 0,
  check (unlock is null or price = 0)
);

comment on table public.hamster_items is
  'Hamster shop catalog. Cosmetic only. Items with an unlock rule are earned offline, never sold.';

insert into public.hamster_items (id, slot, name, price, unlock, sort) values
  ('fur-golden',        'fur',  'Blană aurie',             0, null,           101),
  ('fur-chocolate',     'fur',  'Blană ciocolatie',       40, null,           102),
  ('fur-snow',          'fur',  'Blană albă',             40, null,           103),
  ('fur-grey',          'fur',  'Blană gri',              40, null,           104),
  ('fur-honey',         'fur',  'Blană de miere',         60, null,           105),
  ('fur-lilac',         'fur',  'Blană liliachie',        80, null,           106),
  ('fur-panda',         'fur',  'Blană de panda',        120, null,           107),
  ('body-paw-tee',      'body', 'Tricou cu lăbuță',       40, null,           201),
  ('body-shirt',        'body', 'Cămașă albastră',        50, null,           202),
  ('body-bathrobe',     'body', 'Halat de baie',          50, null,           203),
  ('body-jersey',       'body', 'Tricou de echipă',       60, null,           204),
  ('body-hawaii',       'body', 'Cămașă hawaiiană',       60, null,           205),
  ('body-hoodie',       'body', 'Hanorac verde',          70, null,           206),
  ('body-snow-sweater', 'body', 'Pulover cu fulg',        70, null,           207),
  ('body-overalls',     'body', 'Salopetă',               70, null,           208),
  ('body-sailor',       'body', 'Bluză de marinar',       70, null,           209),
  ('body-raincoat',     'body', 'Impermeabil galben',     80, null,           210),
  ('body-nordic',       'body', 'Pulover nordic',         80, null,           211),
  ('body-dress',        'body', 'Rochiță cu buline',      80, null,           212),
  ('body-chef',         'body', 'Halat de bucătar',       90, null,           213),
  ('body-elf',          'body', 'Costum de spiriduș',    100, null,           214),
  ('body-bee',          'body', 'Costum de albină',      110, null,           215),
  ('body-tuxedo',       'body', 'Smoching',              120, null,           216),
  ('hat-party',         'hat',  'Coif de petrecere',      40, null,           301),
  ('hat-beanie',        'hat',  'Căciulă',                60, null,           302),
  ('hat-flowers',       'hat',  'Coroniță de flori',      70, null,           303),
  ('hat-chef',          'hat',  'Bonetă de bucătar',      70, null,           304),
  ('hat-helmet',        'hat',  'Cască de bicicletă',     80, null,           305),
  ('hat-antlers',       'hat',  'Coarne de ren',          80, null,           306),
  ('hat-witch',         'hat',  'Pălărie de vrăjitor',    90, null,           307),
  ('hat-halo',          'hat',  'Aureolă',                90, null,           308),
  ('hat-horns',         'hat',  'Cornițe',                90, null,           309),
  ('hat-top',           'hat',  'Joben',                 100, null,           310),
  ('hat-crown',         'hat',  'Coroană',                 0, 'weeks_4',      311),
  ('eyes-sun',          'eyes', 'Ochelari de soare',      70, null,           401),
  ('eyes-stars',        'eyes', 'Ochelari-stea',          80, null,           402),
  ('eyes-monocle',      'eyes', 'Monoclu',                90, null,           403),
  ('eyes-hearts',       'eyes', 'Ochelari cu inimioare',   0, 'met_5',        404),
  ('neck-scarf',        'neck', 'Fular în dungi',         40, null,           501),
  ('neck-bandana',      'neck', 'Bandană',                40, null,           502),
  ('neck-bow',          'neck', 'Papion',                 50, null,           503),
  ('neck-tie',          'neck', 'Cravată',                50, null,           504),
  ('back-hiking',       'back', 'Rucsac de drumeție',     80, null,           601),
  ('back-purple-cape',  'back', 'Pelerină mov',           90, null,           602),
  ('back-hero-cape',    'back', 'Pelerină de erou',      100, null,           603),
  ('back-wizard',       'back', 'Mantie de vrăjitor',    110, null,           604),
  ('back-explorer',     'back', 'Rucsac de explorator',    0, 'first_outing', 605),
  ('hand-lollipop',     'hand', 'Acadea',                 30, null,           701),
  ('hand-candy-cane',   'hand', 'Baston de bomboană',     40, null,           702),
  ('hand-pumpkin',      'hand', 'Dovleac',                60, null,           703),
  ('hand-snow-globe',   'hand', 'Glob cu zăpadă',         70, null,           704),
  ('ears-headphones',   'ears', 'Căști',                  90, null,           801),
  ('feet-bunny',        'feet', 'Papuci iepuraș',         60, null,           901);

alter table public.hamster_items enable row level security;
create policy hamster_items_select_all on public.hamster_items
  for select to authenticated using (true);
revoke all on public.hamster_items from anon, authenticated;
grant select on public.hamster_items to authenticated;
grant all on public.hamster_items to service_role;

-- ---------------------------------------------------------------------------
-- point_events: purchases are negative rows in the same ledger, so the balance stays sum(amount).
-- ---------------------------------------------------------------------------
alter table public.point_events drop constraint point_events_reason_check;
alter table public.point_events add constraint point_events_reason_check
  check (reason in ('verified_activity', 'first_meeting', 'impression_received',
                    'offline_week', 'screen_time_drop', 'shop_purchase'));
alter table public.point_events drop constraint point_events_amount_check;
alter table public.point_events add constraint point_events_amount_check
  check (amount <> 0 and (reason = 'shop_purchase') = (amount < 0));

-- ---------------------------------------------------------------------------
-- owns_hamster_item: free items, bought items, and earned items whose rule is met.
-- ---------------------------------------------------------------------------
create or replace function private.owns_hamster_item(p_user uuid, p_item text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.hamster_items i
     where i.id = p_item
       and (
         (i.price = 0 and i.unlock is null)
         or exists (
           select 1 from public.point_events pe
            where pe.user_id = p_user and pe.reason = 'shop_purchase' and pe.ref = i.id
         )
         or (i.unlock = 'first_outing' and exists (
           select 1 from public.point_events pe
            where pe.user_id = p_user and pe.reason = 'verified_activity'
         ))
         or (i.unlock = 'met_5' and (
           select count(*) from public.point_events pe
            where pe.user_id = p_user and pe.reason = 'first_meeting'
         ) >= 5)
         or (i.unlock = 'weeks_4' and (
           select count(*) from public.point_events pe
            where pe.user_id = p_user and pe.reason = 'offline_week'
         ) >= 4)
       )
  );
$$;

-- ---------------------------------------------------------------------------
-- hamster_outfits: one item per slot. No row for 'fur' means the golden fur.
-- ---------------------------------------------------------------------------
create table public.hamster_outfits (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  slot       text not null,
  item_id    text not null references public.hamster_items (id) on delete cascade,
  updated_at timestamptz not null default now(),
  primary key (user_id, slot)
);

-- The item must belong to the slot it is worn in.
create or replace function private.hamster_outfits_check_slot()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from public.hamster_items where id = new.item_id and slot = new.slot) then
    raise exception 'item % does not go in slot %', new.item_id, new.slot using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists hamster_outfits_check_slot on public.hamster_outfits;
create trigger hamster_outfits_check_slot
  before insert or update on public.hamster_outfits
  for each row execute function private.hamster_outfits_check_slot();

alter table public.hamster_outfits enable row level security;
-- What a hamster wears is public, like the profile; hidden between people who blocked each other.
create policy hamster_outfits_select on public.hamster_outfits
  for select to authenticated
  using (not private.is_blocked_between((select auth.uid()), user_id));
-- Writes only through buy_hamster_item / set_hamster_item (ownership is checked there).
revoke all on public.hamster_outfits from anon, authenticated;
grant select on public.hamster_outfits to authenticated;
grant all on public.hamster_outfits to service_role;

-- ---------------------------------------------------------------------------
-- hamster_shop: the catalog as the signed-in user sees it.
-- ---------------------------------------------------------------------------
create or replace view public.hamster_shop
with (security_invoker = false) as
select
  i.id,
  i.slot,
  i.name,
  i.price,
  i.unlock,
  i.sort,
  private.owns_hamster_item(auth.uid(), i.id) as owned,
  exists (select 1 from public.hamster_outfits o where o.user_id = auth.uid() and o.item_id = i.id)
  or (
    i.id = 'fur-golden'
    and not exists (select 1 from public.hamster_outfits o where o.user_id = auth.uid() and o.slot = 'fur')
  ) as worn
from public.hamster_items i
where auth.uid() is not null;

revoke all on public.hamster_shop from anon, public;
grant select on public.hamster_shop to authenticated;

-- ---------------------------------------------------------------------------
-- buy_hamster_item: returns the new balance. Errors are P0001 in Romanian (shown as is).
-- ---------------------------------------------------------------------------
create or replace function public.buy_hamster_item(p_item text)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user    uuid := auth.uid();
  v_item    public.hamster_items%rowtype;
  v_balance integer;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  -- One purchase at a time per user: two tabs cannot spend the same bănuți twice.
  perform 1 from public.profiles where id = v_user for update;
  if not found then
    raise exception 'Nu ai încă un profil.';
  end if;

  select * into v_item from public.hamster_items where id = p_item;
  if not found then
    raise exception 'Obiectul nu există.';
  end if;
  if v_item.unlock is not null then
    raise exception 'Asta nu se cumpără: se câștigă offline.';
  end if;
  if private.owns_hamster_item(v_user, p_item) then
    raise exception 'Îl ai deja.';
  end if;

  select coalesce(sum(pe.amount), 0) into v_balance from public.point_events pe where pe.user_id = v_user;
  if v_balance < v_item.price then
    raise exception 'Nu ai destui bănuți: îți mai trebuie %.', v_item.price - v_balance;
  end if;

  insert into public.point_events (user_id, reason, amount, ref)
  values (v_user, 'shop_purchase', -v_item.price, v_item.id);

  insert into public.hamster_outfits (user_id, slot, item_id)
  values (v_user, v_item.slot, v_item.id)
  on conflict (user_id, slot) do update set item_id = excluded.item_id, updated_at = now();

  return v_balance - v_item.price;
end;
$$;

-- ---------------------------------------------------------------------------
-- set_hamster_item: puts an owned item on (p_item), or takes the slot off (p_item null;
-- for fur that means the golden fur again).
-- ---------------------------------------------------------------------------
create or replace function public.set_hamster_item(p_slot text, p_item text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if p_slot not in ('fur', 'body', 'hat', 'eyes', 'neck', 'back', 'hand', 'ears', 'feet') then
    raise exception 'Locul ăsta nu există.';
  end if;

  if p_item is null then
    delete from public.hamster_outfits where user_id = v_user and slot = p_slot;
    return;
  end if;

  if not exists (select 1 from public.hamster_items where id = p_item and slot = p_slot) then
    raise exception 'Obiectul nu se poartă acolo.';
  end if;
  if not private.owns_hamster_item(v_user, p_item) then
    raise exception 'Nu ai încă obiectul ăsta.';
  end if;

  insert into public.hamster_outfits (user_id, slot, item_id)
  values (v_user, p_slot, p_item)
  on conflict (user_id, slot) do update set item_id = excluded.item_id, updated_at = now();
end;
$$;

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------
revoke all on function private.owns_hamster_item(uuid, text)   from public, anon;
revoke all on function private.hamster_outfits_check_slot()    from public, anon, authenticated;
-- hamster_shop calls owns_hamster_item with the caller's privileges (functions in views always
-- are), so the API role needs EXECUTE. The private schema is not exposed as RPC.
grant execute on function private.owns_hamster_item(uuid, text) to authenticated, service_role;

revoke all on function public.buy_hamster_item(text)       from public, anon;
revoke all on function public.set_hamster_item(text, text) from public, anon;
grant execute on function public.buy_hamster_item(text)       to authenticated;
grant execute on function public.set_hamster_item(text, text) to authenticated;
