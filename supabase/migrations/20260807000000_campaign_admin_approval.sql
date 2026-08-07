-- Require explicit admin approval before campaigns become public.
-- Existing active campaigns remain active; new application submissions use pending.

alter table public.campaigns
  drop constraint if exists campaigns_status_check;

alter table public.campaigns
  add constraint campaigns_status_check
  check (status in ('draft', 'pending', 'active', 'paused', 'rejected', 'completed'));

alter table public.campaigns
  alter column status set default 'pending';

-- Approval is meaningless if a user can assign themselves the admin role.
-- Profiles are created by the auth trigger; clients may edit display fields only.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),
    coalesce(new.raw_user_meta_data->>'avatar_url', ''),
    'user'
  )
  on conflict (id) do update set
    email = excluded.email,
    updated_at = now();
  return new;
end;
$$;

drop policy if exists "profiles_insert_own" on public.profiles;

revoke update on public.profiles from authenticated;
grant update (full_name, avatar_url, updated_at) on public.profiles to authenticated;

-- Enforce the approval boundary even when a client talks to Supabase directly.
drop policy if exists "campaigns_seller_insert" on public.campaigns;
create policy "campaigns_seller_insert"
  on public.campaigns for insert
  with check (
    auth.uid() = creator_id
    and status = 'pending'
    and is_featured = false
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('seller', 'admin')
    )
  );

drop policy if exists "campaigns_seller_update" on public.campaigns;
create policy "campaigns_seller_update"
  on public.campaigns for update
  using (
    auth.uid() = creator_id
    or exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
    or (
      auth.uid() = creator_id
      and status = 'pending'
      and is_featured = false
    )
  );
