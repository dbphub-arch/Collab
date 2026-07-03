-- DBPHUB Billing OS - Core schema
-- Tables: company_settings, clients, invoices, invoice_items, payments
-- Storage: payment-proofs, company-logos

create extension if not exists "pgcrypto";

-- ─── company_settings ────────────────────────────────────────────────────
-- One row per authenticated user, holds the issuer profile used on invoices.
create table if not exists public.company_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  company_name text not null default '',
  trn text not null default '',
  email text not null default '',
  phone text not null default '',
  address text not null default '',
  logo_url text,
  bank_name text not null default '',
  bank_account_name text not null default '',
  bank_account_number text not null default '',
  bank_iban text not null default '',
  currency text not null default 'AED',
  vat_rate numeric(5, 2) not null default 5.00,
  invoice_prefix text not null default 'INV-',
  next_invoice_number integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ─── clients ──────────────────────────────────────────────────────────────
create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  email text,
  phone text,
  address text,
  trn text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists clients_user_id_idx on public.clients (user_id);

-- ─── invoices ─────────────────────────────────────────────────────────────
create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  client_id uuid not null references public.clients (id) on delete restrict,
  invoice_number text not null,
  issue_date date not null default current_date,
  due_date date not null default current_date,
  status text not null default 'draft'
    check (status in ('draft', 'sent', 'paid', 'partially_paid', 'overdue', 'cancelled')),
  subtotal numeric(14, 2) not null default 0,
  vat_rate numeric(5, 2) not null default 5.00,
  vat_amount numeric(14, 2) not null default 0,
  total numeric(14, 2) not null default 0,
  amount_paid numeric(14, 2) not null default 0,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, invoice_number)
);

create index if not exists invoices_user_id_idx on public.invoices (user_id);
create index if not exists invoices_client_id_idx on public.invoices (client_id);
create index if not exists invoices_status_idx on public.invoices (status);

-- ─── invoice_items ────────────────────────────────────────────────────────
create table if not exists public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  description text not null,
  quantity numeric(12, 2) not null default 1,
  unit_price numeric(14, 2) not null default 0,
  amount numeric(14, 2) not null default 0,
  sort_order integer not null default 0
);

create index if not exists invoice_items_invoice_id_idx on public.invoice_items (invoice_id);

-- ─── payments ─────────────────────────────────────────────────────────────
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  invoice_id uuid not null references public.invoices (id) on delete cascade,
  amount numeric(14, 2) not null,
  payment_date date not null default current_date,
  method text not null default 'bank_transfer'
    check (method in ('bank_transfer', 'cash', 'card', 'cheque', 'other')),
  reference text,
  proof_path text,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists payments_user_id_idx on public.payments (user_id);
create index if not exists payments_invoice_id_idx on public.payments (invoice_id);

-- ─── updated_at triggers ────────────────────────────────────────────────
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_updated_at on public.company_settings;
create trigger set_updated_at before update on public.company_settings
  for each row execute function public.set_updated_at();

drop trigger if exists set_updated_at on public.clients;
create trigger set_updated_at before update on public.clients
  for each row execute function public.set_updated_at();

drop trigger if exists set_updated_at on public.invoices;
create trigger set_updated_at before update on public.invoices
  for each row execute function public.set_updated_at();

-- ─── keep invoices.amount_paid / status in sync with payments ────────────
create or replace function public.recalc_invoice_paid_amount()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  target_invoice_id uuid;
  paid numeric(14, 2);
  inv_total numeric(14, 2);
begin
  target_invoice_id := coalesce(new.invoice_id, old.invoice_id);

  select coalesce(sum(amount), 0) into paid
  from public.payments
  where invoice_id = target_invoice_id;

  select total into inv_total from public.invoices where id = target_invoice_id;

  update public.invoices
  set amount_paid = paid,
      status = case
        when paid <= 0 then (case when status = 'cancelled' then status else 'sent' end)
        when paid >= inv_total then 'paid'
        else 'partially_paid'
      end
  where id = target_invoice_id
    and status <> 'draft'
    and status <> 'cancelled';

  return null;
end;
$$;

drop trigger if exists payments_after_change on public.payments;
create trigger payments_after_change
  after insert or update or delete on public.payments
  for each row execute function public.recalc_invoice_paid_amount();

-- ─── Row Level Security ───────────────────────────────────────────────────
alter table public.company_settings enable row level security;
alter table public.clients enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_items enable row level security;
alter table public.payments enable row level security;

create policy "company_settings_owner_select" on public.company_settings
  for select using (auth.uid() = user_id);
create policy "company_settings_owner_insert" on public.company_settings
  for insert with check (auth.uid() = user_id);
create policy "company_settings_owner_update" on public.company_settings
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "company_settings_owner_delete" on public.company_settings
  for delete using (auth.uid() = user_id);

create policy "clients_owner_select" on public.clients
  for select using (auth.uid() = user_id);
create policy "clients_owner_insert" on public.clients
  for insert with check (auth.uid() = user_id);
create policy "clients_owner_update" on public.clients
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "clients_owner_delete" on public.clients
  for delete using (auth.uid() = user_id);

create policy "invoices_owner_select" on public.invoices
  for select using (auth.uid() = user_id);
create policy "invoices_owner_insert" on public.invoices
  for insert with check (auth.uid() = user_id);
create policy "invoices_owner_update" on public.invoices
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "invoices_owner_delete" on public.invoices
  for delete using (auth.uid() = user_id);

create policy "invoice_items_owner_select" on public.invoice_items
  for select using (auth.uid() = user_id);
create policy "invoice_items_owner_insert" on public.invoice_items
  for insert with check (auth.uid() = user_id);
create policy "invoice_items_owner_update" on public.invoice_items
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "invoice_items_owner_delete" on public.invoice_items
  for delete using (auth.uid() = user_id);

create policy "payments_owner_select" on public.payments
  for select using (auth.uid() = user_id);
create policy "payments_owner_insert" on public.payments
  for insert with check (auth.uid() = user_id);
create policy "payments_owner_update" on public.payments
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "payments_owner_delete" on public.payments
  for delete using (auth.uid() = user_id);

-- ─── Storage buckets ──────────────────────────────────────────────────────
insert into storage.buckets (id, name, public)
values ('payment-proofs', 'payment-proofs', false)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('company-logos', 'company-logos', true)
on conflict (id) do nothing;

-- Files are stored under a `${auth.uid()}/...` prefix so ownership can be
-- checked from the first path segment without an extra lookup table.
create policy "payment_proofs_owner_select" on storage.objects
  for select using (
    bucket_id = 'payment-proofs' and auth.uid()::text = (storage.foldername(name))[1]
  );
create policy "payment_proofs_owner_insert" on storage.objects
  for insert with check (
    bucket_id = 'payment-proofs' and auth.uid()::text = (storage.foldername(name))[1]
  );
create policy "payment_proofs_owner_update" on storage.objects
  for update using (
    bucket_id = 'payment-proofs' and auth.uid()::text = (storage.foldername(name))[1]
  );
create policy "payment_proofs_owner_delete" on storage.objects
  for delete using (
    bucket_id = 'payment-proofs' and auth.uid()::text = (storage.foldername(name))[1]
  );

-- No SELECT policy needed for reads: the bucket itself is flagged `public`,
-- so object URLs are served directly without an RLS check. Adding a broad
-- SELECT policy here would additionally allow listing/enumerating all files.
create policy "company_logos_owner_insert" on storage.objects
  for insert with check (
    bucket_id = 'company-logos' and auth.uid()::text = (storage.foldername(name))[1]
  );
create policy "company_logos_owner_update" on storage.objects
  for update using (
    bucket_id = 'company-logos' and auth.uid()::text = (storage.foldername(name))[1]
  );
create policy "company_logos_owner_delete" on storage.objects
  for delete using (
    bucket_id = 'company-logos' and auth.uid()::text = (storage.foldername(name))[1]
  );
