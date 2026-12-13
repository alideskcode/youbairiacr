alter table public.digital_products drop constraint digital_products_status_check;
alter table public.digital_products add constraint digital_products_status_check
  check (status in ('active','draft','archived','coming_soon'));
alter policy digital_products_public_read on public.digital_products
  using (status in ('active','coming_soon') or creator_id = auth.uid());

create table public.product_interest (
  product_id uuid references public.digital_products on delete cascade,
  user_id uuid default auth.uid() references auth.users on delete cascade,
  intent text not null check (intent in ('use','buy')),
  primary key (product_id,user_id)
);
alter table public.product_interest enable row level security;
revoke all on public.product_interest from anon, authenticated;
grant select, insert on public.product_interest to authenticated;
grant update(intent) on public.product_interest to authenticated;

create policy interest_self on public.product_interest for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (
    select from public.digital_products p where p.id = product_id
      and p.status = 'coming_soon' and p.creator_id <> auth.uid()
  ));

-- Only the creator can see totals. Individual responses remain private.
create function public.launch_totals(launch_id uuid)
returns table (users_count bigint, buyers_count bigint)
language sql stable security definer set search_path = '' as $$
  select count(*) filter (where i.intent = 'use'), count(*) filter (where i.intent = 'buy')
  from public.digital_products p left join public.product_interest i on i.product_id = p.id
  where p.id = launch_id and p.creator_id = auth.uid()
  group by p.id
$$;
revoke execute on function public.launch_totals(uuid) from public;
grant execute on function public.launch_totals(uuid) to authenticated;

insert into storage.buckets (id,name,public,allowed_mime_types,file_size_limit)
values ('launch-covers','launch-covers',true,array['image/png','image/jpeg','image/webp'],5242880),
       ('launch-files','launch-files',false,null,null);

create policy launch_upload on storage.objects for insert to authenticated
  with check (bucket_id in ('launch-files','launch-covers') and (storage.foldername(name))[1] = auth.uid()::text);
create policy launch_read on storage.objects for select to authenticated
  using (bucket_id in ('launch-files','launch-covers') and (storage.foldername(name))[1] = auth.uid()::text);
create policy launch_cleanup on storage.objects for delete to authenticated
  using (bucket_id in ('launch-files','launch-covers') and (storage.foldername(name))[1] = auth.uid()::text);
