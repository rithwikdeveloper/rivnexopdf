create type public.app_role as enum ('admin','user');
create table public.user_roles (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete cascade not null, role app_role not null, created_at timestamptz not null default now(), unique(user_id, role));
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "own roles read" on public.user_roles for select to authenticated using (auth.uid() = user_id);

create or replace function public.has_role(_user_id uuid, _role app_role) returns boolean language sql stable security definer set search_path = public as $$ select exists (select 1 from public.user_roles where user_id=_user_id and role=_role) $$;
revoke execute on function public.has_role(uuid, app_role) from anon, public;
grant execute on function public.has_role(uuid, app_role) to authenticated, service_role;

create table public.admin_accounts (username text primary key check (username ~ '^[a-z0-9_.-]{3,32}$'), user_id uuid not null unique references auth.users(id) on delete cascade, created_at timestamptz not null default now());
grant all on public.admin_accounts to service_role;
alter table public.admin_accounts enable row level security;

create table public.login_attempts (id bigserial primary key, key text not null, success boolean not null, created_at timestamptz not null default now());
create index on public.login_attempts(key, created_at);
grant all on public.login_attempts to service_role;
grant usage on sequence public.login_attempts_id_seq to service_role;
alter table public.login_attempts enable row level security;

create table public.audit_log (id bigserial primary key, actor_id uuid, actor_label text, action text not null, target text, result text not null, details jsonb, created_at timestamptz not null default now());
grant all on public.audit_log to service_role;
grant usage on sequence public.audit_log_id_seq to service_role;
alter table public.audit_log enable row level security;

create table public.site_settings (key text primary key, value jsonb not null, updated_at timestamptz not null default now());
grant select on public.site_settings to anon, authenticated;
grant all on public.site_settings to service_role;
alter table public.site_settings enable row level security;
create policy "public read settings" on public.site_settings for select to anon, authenticated using (true);
insert into public.site_settings(key, value) values ('site', '{}'::jsonb);

create table public.pdf_tools (slug text primary key, name text not null, description text not null, category text not null, sort_order int not null default 0, enabled boolean not null default true, maintenance_message text, updated_at timestamptz not null default now());
grant select on public.pdf_tools to anon, authenticated;
grant all on public.pdf_tools to service_role;
alter table public.pdf_tools enable row level security;
create policy "public read tools" on public.pdf_tools for select to anon, authenticated using (true);
insert into public.pdf_tools(slug,name,description,category,sort_order) values
('merge','Merge PDF','Combine several PDFs into one file.','Organize',1),
('split','Split PDF','Extract a page range into a new PDF.','Organize',2),
('delete-pages','Delete Pages','Remove selected pages from a PDF.','Organize',3),
('rotate','Rotate PDF','Rotate all pages of a PDF.','Organize',4),
('compress','Compress PDF','Re-save a PDF with a compact structure.','Optimize',5),
('image-to-pdf','Image to PDF','Turn JPG or PNG images into a PDF.','Convert',6),
('pdf-to-image','PDF to Image','Export each page as a PNG image.','Convert',7),
('watermark','Watermark','Stamp text across every page.','Edit',8),
('page-numbers','Page Numbers','Add page numbers to every page.','Edit',9),
('viewer','PDF Viewer','Read a PDF page by page in your browser.','View',10);

create table public.faqs (id uuid primary key default gen_random_uuid(), question text not null, answer text not null, sort_order int not null default 0, published boolean not null default true, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
grant select on public.faqs to anon, authenticated;
grant all on public.faqs to service_role;
alter table public.faqs enable row level security;
create policy "public read faqs" on public.faqs for select to anon, authenticated using (published);

alter table public.profiles add column status text not null default 'active' check (status in ('active','suspended'));
revoke insert, update on public.profiles from authenticated, anon;
grant update (display_name, avatar_url) on public.profiles to authenticated;
grant all on public.profiles to service_role;

drop policy if exists "own history insert" on public.tool_history;
create policy "own history insert" on public.tool_history for insert to authenticated with check (
  auth.uid() = user_id
  and exists (select 1 from public.pdf_tools t where t.slug = tool and t.enabled)
  and not exists (select 1 from public.profiles p where p.id = auth.uid() and p.status = 'suspended')
);
grant all on public.tool_history to service_role;