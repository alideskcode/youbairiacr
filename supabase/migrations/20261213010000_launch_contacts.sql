alter table public.digital_products add column contact_method text not null default 'none'
  check (contact_method in ('none','email','phone'));
alter table public.product_interest
  drop constraint product_interest_intent_check,
  add constraint product_interest_intent_check check (intent in ('use','buy','waitlist')),
  add column contact text;

-- All submissions go through a single validated write, including changes of intent.
revoke insert, update(intent) on public.product_interest from authenticated;
grant delete on public.product_interest to authenticated;
create function public.submit_interest(launch_id uuid, choice text, details text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  method text;
  value text := nullif(btrim(details), '');
begin
  select contact_method into method from public.digital_products
    where id = launch_id and status = 'coming_soon' and creator_id <> auth.uid()
    for share;
  if not found then raise exception 'Launch unavailable'; end if;
  if method = 'email' then
    if value is null or length(value) > 254 or value !~ '^[^[:space:]@,;<>]+@[^[:space:]@,;<>]+[.][^[:space:]@,;<>]+$'
      then raise exception 'Enter a valid email address'; end if;
  elsif method = 'phone' then
    value := regexp_replace(value, '[ ()-]', '', 'g');
    if value is null or value !~ '^[+]?[0-9]{7,15}$'
      then raise exception 'Enter a mobile number with 7 to 15 digits'; end if;
  else
    value := null;
  end if;
  insert into public.product_interest(product_id,user_id,intent,contact)
    values(launch_id,auth.uid(),choice,value)
    on conflict(product_id,user_id) do update set intent=excluded.intent,contact=excluded.contact;
end $$;

-- Only expose contacts for the caller's own listings. Do not disclose account IDs.
create function public.launch_responses(launch_id uuid)
returns table(intent text,contact text) language sql stable security definer set search_path = '' as $$
  select i.intent,i.contact from public.product_interest i
  join public.digital_products p on p.id=i.product_id
  where p.id=launch_id and p.creator_id=auth.uid()
$$;

-- A subscription belongs to a store across all its launches. Never expose the
-- subscriber email to a seller who only asked for a mobile number.
create table public.store_alerts (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references auth.users on delete cascade,
  subscriber_id uuid not null default auth.uid() references auth.users on delete cascade,
  sent_at timestamptz,
  unique(creator_id,subscriber_id),
  check (creator_id <> subscriber_id)
);
alter table public.store_alerts enable row level security;
revoke all on public.store_alerts from authenticated,anon;
grant select,delete on public.store_alerts to authenticated;
grant insert(creator_id) on public.store_alerts to authenticated;
grant select,update on public.store_alerts to service_role;
create policy own_alerts on public.store_alerts for select to authenticated using(subscriber_id=auth.uid());
create policy cancel_alert on public.store_alerts for delete to authenticated using(subscriber_id=auth.uid());
create policy request_alert on public.store_alerts for insert to authenticated
  with check(subscriber_id=auth.uid() and exists(
    select from public.digital_products p where p.creator_id=store_alerts.creator_id and p.status='coming_soon'
  ) and not exists(
    select from public.digital_products p where p.creator_id=store_alerts.creator_id and p.status='active'
  ));

create function public.pending_store_alerts()
returns table(id uuid,creator_id uuid,email text)
language sql stable security definer set search_path = '' as $$
  select a.id,a.creator_id,u.email::text from public.store_alerts a
  join auth.users u on u.id=a.subscriber_id
  where a.sent_at is null and u.email_confirmed_at is not null and u.email is not null
    and exists(select from public.digital_products p where p.creator_id=a.creator_id and p.status='active')
  order by a.id limit 100
$$;
revoke execute on function public.pending_store_alerts() from public,anon,authenticated;
grant execute on function public.pending_store_alerts() to service_role;
revoke execute on function public.submit_interest(uuid,text,text),public.launch_responses(uuid) from public;
grant execute on function public.submit_interest(uuid,text,text),public.launch_responses(uuid) to authenticated;
