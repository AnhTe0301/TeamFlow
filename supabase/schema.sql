-- =====================================================================
-- TeamFlow — supabase/schema.sql (SPEC v3.2, Mục 3 và 5)
-- Chạy trong Supabase → SQL Editor. Chạy lại được từ đầu.
-- ⚠️ CHẠY LẠI SẼ XÓA SẠCH DỮ LIỆU 6 BẢNG (drop table). Chỉ chạy lại khi chưa có dữ liệu thật.
-- =====================================================================

-- ---------- 0. Dọn bản cũ ----------
drop trigger if exists on_auth_user_created on auth.users;
drop function if exists public.handle_new_user() cascade;
drop table if exists public.messages, public.task_updates, public.tasks,
  public.project_members, public.projects, public.users cascade;
drop function if exists public.is_member(uuid) cascade;

-- ---------- 1. Sáu bảng ----------
create table public.users (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text not null,
  email       text unique not null,
  avatar_url  text
);

create table public.projects (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  invite_code  text unique not null check (invite_code ~ '^TF-[0-9]{4}$'),
  owner_id     uuid not null references public.users(id),
  created_at   timestamptz not null default now()
);

create table public.project_members (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references public.projects(id) on delete cascade,
  user_id     uuid not null references public.users(id),
  role        text not null check (role in ('leader', 'reviewer', 'member')),
  unique (project_id, user_id)
);
-- Mỗi nhóm chỉ có 1 trưởng nhóm (SPEC 2.4)
create unique index one_leader_per_project on public.project_members (project_id) where role = 'leader';

create table public.tasks (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid not null references public.projects(id) on delete cascade,
  title         text not null,
  description   text,
  assignee_id   uuid not null references public.users(id),
  reviewer_id   uuid references public.users(id),
  status        text not null default 'todo'
                check (status in ('todo', 'in_progress', 'in_review', 'needs_changes', 'done')),
  deadline      timestamptz not null,
  submitted_at  timestamptz,
  created_at    timestamptz not null default now()
);

create table public.task_updates (
  id              uuid primary key default gen_random_uuid(),
  task_id         uuid not null references public.tasks(id) on delete cascade,
  user_id         uuid references public.users(id),   -- null = hệ thống tự duyệt
  action_type     text not null check (action_type in ('update', 'submit', 'approve', 'request_changes', 'edit')),
  content         text not null,
  attachment_url  text,
  created_at      timestamptz not null default now()
);

create table public.messages (
  id                 uuid primary key default gen_random_uuid(),
  project_id         uuid not null references public.projects(id) on delete cascade,
  sender_id          uuid references public.users(id),  -- null = Bot
  content            text not null,
  reply_to_id        uuid references public.messages(id) on delete set null,
  linked_task_id     uuid references public.tasks(id) on delete set null,
  attachment_url     text,
  has_attachment     boolean not null default false,
  interaction_score  integer not null default 0 check (interaction_score between 0 and 5),
  created_at         timestamptz not null default now()
);

-- ---------- 2. Index (SPEC Mục 3) ----------
create index idx_messages_project_created on public.messages (project_id, created_at desc);
create index idx_tasks_project_assignee   on public.tasks (project_id, assignee_id);
create index idx_task_updates_task_created on public.task_updates (task_id, created_at asc);

-- ---------- 3. Trigger: đăng ký tài khoản → tự thêm dòng vào public.users (SPEC Bảng 1) ----------
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.users (id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)), new.email);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- 4. RLS (SPEC 5.1): trình duyệt CHỈ ĐỌC, ghi qua /api bằng service role ----------
-- Hàm phụ: "tôi có thuộc nhóm này không". security definer để policy của project_members
-- không tự gọi lại chính nó (tránh lỗi infinite recursion).
create function public.is_member(p_project_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.project_members
                 where project_id = p_project_id and user_id = auth.uid());
$$;

alter table public.users           enable row level security;
alter table public.projects        enable row level security;
alter table public.project_members enable row level security;
alter table public.tasks           enable row level security;
alter table public.task_updates    enable row level security;
alter table public.messages        enable row level security;

-- users: đọc chính mình + người cùng nhóm; chỉ sửa full_name, avatar_url của chính mình
create policy "users_read" on public.users for select using (
  id = auth.uid() or exists (
    select 1 from public.project_members me
    join public.project_members other on other.project_id = me.project_id
    where me.user_id = auth.uid() and other.user_id = users.id)
);
create policy "users_update_self" on public.users for update
  using (id = auth.uid()) with check (id = auth.uid());
revoke update on public.users from anon, authenticated;
grant update (full_name, avatar_url) on public.users to authenticated;

create policy "member_read" on public.projects        for select using (public.is_member(id));
create policy "member_read" on public.project_members for select using (public.is_member(project_id));
create policy "member_read" on public.tasks           for select using (public.is_member(project_id));
create policy "member_read" on public.messages        for select using (public.is_member(project_id));
create policy "member_read" on public.task_updates    for select using (
  exists (select 1 from public.tasks t where t.id = task_id and public.is_member(t.project_id))
);
-- KHÔNG tạo policy insert/update/delete cho projects, project_members, tasks, task_updates, messages.

-- ---------- 5. Realtime cho chat (SPEC 6) ----------
alter publication supabase_realtime add table public.messages;

-- ---------- 6. Storage (SPEC 5.2) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('teamflow-attachments', 'teamflow-attachments', false, 10485760, array[
  'image/jpeg','image/png','image/webp','image/gif','application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/zip'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Chỉ thành viên nhóm (thư mục đầu tiên của đường dẫn = project_id) được upload và đọc
drop policy if exists "teamflow_member_upload" on storage.objects;
drop policy if exists "teamflow_member_read" on storage.objects;

create policy "teamflow_member_upload" on storage.objects for insert to authenticated
with check (
  bucket_id = 'teamflow-attachments'
  and (storage.foldername(name))[1] in (
    select project_id::text from public.project_members where user_id = auth.uid())
);

create policy "teamflow_member_read" on storage.objects for select to authenticated
using (
  bucket_id = 'teamflow-attachments'
  and (storage.foldername(name))[1] in (
    select project_id::text from public.project_members where user_id = auth.uid())
);
