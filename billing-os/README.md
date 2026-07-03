# DBPHUB Billing OS — Core

A lightweight billing and invoicing app for DBPHUB, built with React, Tailwind CSS, and Supabase (Auth, Database, Storage).

## Modules

- **Dashboard** — totals invoiced/collected, outstanding balance, VAT collected, recent invoices.
- **Clients** — create, edit, delete clients (name, contact info, TRN).
- **Invoices** — create invoices with line items, automatic 5% VAT calculation, status tracking, PDF download.
- **Payments** — record payments against invoices with method/reference and an uploaded payment-proof file (receipt, bank slip, screenshot).
- **Settings** — company profile, logo, VAT rate, invoice numbering, bank details used on invoice PDFs.

## Stack

- React 19 + TypeScript + Vite
- Tailwind CSS v4
- React Router
- Supabase JS (`@supabase/supabase-js`) for Auth, Postgres, and Storage
- `jspdf` + `jspdf-autotable` for client-side invoice PDF generation

## Getting started

### 1. Create a Supabase project

Create a project at [supabase.com](https://supabase.com), then run the migration in
`supabase/migrations/0001_init.sql` against it (via the SQL editor, or the Supabase CLI:
`supabase db push`).

The migration creates:
- `company_settings`, `clients`, `invoices`, `invoice_items`, `payments` tables, all with row-level
  security scoped to `auth.uid()`.
- A trigger that keeps `invoices.amount_paid` and `invoices.status` in sync whenever payments are
  inserted, updated, or deleted.
- Two storage buckets: `payment-proofs` (private, one folder per user) and `company-logos` (public read).

In **Authentication → Providers**, email/password sign-up is enabled by default, which is all this
app uses.

### 2. Configure environment variables

```bash
cp .env.example .env
```

Fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from your Supabase project's API settings.

### 3. Install and run

```bash
npm install
npm run dev
```

Sign up for an account from the login screen — a `company_settings` row is created automatically on
first login. Fill in your company profile under **Settings** before creating invoices, since that
data (name, TRN, bank details, VAT rate, invoice numbering) is what appears on invoice PDFs.

### 4. Build for production

```bash
npm run build
```

## Notes on VAT and invoice numbering

- VAT defaults to 5% (configurable per invoice, and as a default in Settings).
- Invoice numbers are generated from the `invoice_prefix` + `next_invoice_number` in Settings, and
  the counter auto-increments each time a new invoice is created (editable in Settings if you need to
  reset it).
- Invoice status (`draft`, `sent`, `partially_paid`, `paid`, `cancelled`) is largely automatic: recording
  a payment moves a `sent` invoice to `partially_paid` or `paid` based on the amount paid vs. total.
