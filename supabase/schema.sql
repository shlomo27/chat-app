-- Run this in the Supabase SQL Editor to set up the MVP schema.
-- It creates: profiles, conversations, conversation_members, messages
-- with Row-Level Security policies suitable for a private chat app.

-- ============ PROFILES ============
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  email text,
  phone text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "profiles are viewable by authenticated users" on public.profiles;
create policy "profiles are viewable by authenticated users"
  on public.profiles for select
  to authenticated
  using (true);

drop policy if exists "users can insert their own profile" on public.profiles;
create policy "users can insert their own profile"
  on public.profiles for insert
  to authenticated
  with check (id = auth.uid());

drop policy if exists "users can update their own profile" on public.profiles;
create policy "users can update their own profile"
  on public.profiles for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- Auto-create a profile row whenever a new auth.users row is inserted.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, phone, display_name)
  values (
    new.id,
    new.email,
    new.phone,
    coalesce(new.raw_user_meta_data->>'display_name', split_part(coalesce(new.email, ''), '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============ CONVERSATIONS ============
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid not null references public.profiles(id) on delete cascade
);

create table if not exists public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);

create index if not exists conversation_members_user_idx
  on public.conversation_members (user_id);

alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;

-- Helper to check membership without recursive RLS lookups.
create or replace function public.is_member(p_conversation uuid, p_user uuid)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.conversation_members
    where conversation_id = p_conversation and user_id = p_user
  );
$$;

drop policy if exists "members can read conversations" on public.conversations;
create policy "members can read conversations"
  on public.conversations for select
  to authenticated
  using (public.is_member(id, auth.uid()));

drop policy if exists "users can create conversations" on public.conversations;
create policy "users can create conversations"
  on public.conversations for insert
  to authenticated
  with check (created_by = auth.uid());

drop policy if exists "members can read membership" on public.conversation_members;
create policy "members can read membership"
  on public.conversation_members for select
  to authenticated
  using (public.is_member(conversation_id, auth.uid()));

drop policy if exists "users can join via creator" on public.conversation_members;
create policy "users can join via creator"
  on public.conversation_members for insert
  to authenticated
  with check (
    user_id = auth.uid()
    or exists (
      select 1 from public.conversations c
      where c.id = conversation_id and c.created_by = auth.uid()
    )
  );

-- ============ MESSAGES ============
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (length(content) > 0 and length(content) <= 4000),
  is_anonymous boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists messages_conversation_created_idx
  on public.messages (conversation_id, created_at);

alter table public.messages enable row level security;

drop policy if exists "members can read messages" on public.messages;
create policy "members can read messages"
  on public.messages for select
  to authenticated
  using (public.is_member(conversation_id, auth.uid()));

drop policy if exists "members can send messages" on public.messages;
create policy "members can send messages"
  on public.messages for insert
  to authenticated
  with check (
    sender_id = auth.uid()
    and public.is_member(conversation_id, auth.uid())
  );

-- Enable Realtime for messages so clients get push updates.
alter publication supabase_realtime add table public.messages;
