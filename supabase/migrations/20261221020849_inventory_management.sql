create table if not exists public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 2 and 120),
  unit text not null check (char_length(trim(unit)) between 1 and 20),
  current_stock numeric(12,3) not null default 0 check (current_stock >= 0),
  minimum_stock numeric(12,3) not null default 0 check (minimum_stock >= 0),
  unit_cost numeric(12,2) not null default 0 check (unit_cost >= 0),
  supplier_name text,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint inventory_items_id_restaurant_unique unique (id, restaurant_id)
);

create table if not exists public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  item_id uuid not null,
  movement_type text not null check (movement_type in ('purchase','usage','waste')),
  quantity numeric(12,3) not null check (quantity > 0),
  unit_cost numeric(12,2) not null default 0 check (unit_cost >= 0),
  note text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint inventory_movements_item_restaurant_fkey
    foreign key (item_id, restaurant_id)
    references public.inventory_items(id, restaurant_id)
    on delete restrict
);

create index if not exists inventory_items_restaurant_active_idx
  on public.inventory_items (restaurant_id, is_active, name);
create index if not exists inventory_movements_restaurant_created_idx
  on public.inventory_movements (restaurant_id, created_at desc);
create index if not exists inventory_movements_item_created_idx
  on public.inventory_movements (item_id, created_at desc);

alter table public.inventory_items enable row level security;
alter table public.inventory_movements enable row level security;

grant select, insert, update, delete on public.inventory_items to authenticated;
grant select, insert on public.inventory_movements to authenticated;

create policy "Owners manage inventory items"
on public.inventory_items for all to authenticated
using (
  exists (select 1 from public.restaurants r
    where r.id = inventory_items.restaurant_id
      and r.owner_id = (select auth.uid()))
)
with check (
  exists (select 1 from public.restaurants r
    where r.id = inventory_items.restaurant_id
      and r.owner_id = (select auth.uid()))
);

create policy "Owners read inventory movements"
on public.inventory_movements for select to authenticated
using (
  exists (select 1 from public.restaurants r
    where r.id = inventory_movements.restaurant_id
      and r.owner_id = (select auth.uid()))
);

create policy "Owners record inventory movements"
on public.inventory_movements for insert to authenticated
with check (
  created_by = (select auth.uid())
  and exists (select 1 from public.restaurants r
    where r.id = inventory_movements.restaurant_id
      and r.owner_id = (select auth.uid()))
);

create or replace function public.apply_inventory_movement()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.inventory_items
  set current_stock = current_stock +
      case when new.movement_type = 'purchase' then new.quantity else -new.quantity end,
      updated_at = now()
  where id = new.item_id
    and restaurant_id = new.restaurant_id
    and (new.movement_type = 'purchase' or current_stock >= new.quantity);

  if not found then
    raise exception 'Insufficient stock or inventory item not found for this restaurant';
  end if;

  return new;
end;
$$;

create trigger inventory_movement_updates_stock
after insert on public.inventory_movements
for each row execute function public.apply_inventory_movement();

revoke all on function public.apply_inventory_movement() from public, anon, authenticated;
