import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useCompanySettings } from '../lib/useCompanySettings'
import type { CompanySettings } from '../lib/types'

type FormState = Omit<CompanySettings, 'user_id' | 'created_at' | 'updated_at' | 'logo_url'>

export function Settings() {
  const { user } = useAuth()
  const { notify } = useToast()
  const { settings, loading, refresh } = useCompanySettings()

  const [form, setForm] = useState<FormState | null>(null)
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!settings) return
    setForm({
      company_name: settings.company_name,
      trn: settings.trn,
      email: settings.email,
      phone: settings.phone,
      address: settings.address,
      bank_name: settings.bank_name,
      bank_account_name: settings.bank_account_name,
      bank_account_number: settings.bank_account_number,
      bank_iban: settings.bank_iban,
      currency: settings.currency,
      vat_rate: settings.vat_rate,
      invoice_prefix: settings.invoice_prefix,
      next_invoice_number: settings.next_invoice_number,
    })
  }, [settings])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!user || !form) return
    setSaving(true)

    let logoUrl = settings?.logo_url ?? null
    if (logoFile) {
      const ext = logoFile.name.split('.').pop()
      const path = `${user.id}/logo.${ext}`
      const { error: uploadError } = await supabase.storage
        .from('company-logos')
        .upload(path, logoFile, { upsert: true })
      if (uploadError) {
        notify(`Logo upload failed: ${uploadError.message}`, 'error')
        setSaving(false)
        return
      }
      const { data } = supabase.storage.from('company-logos').getPublicUrl(path)
      logoUrl = data.publicUrl
    }

    const { error } = await supabase
      .from('company_settings')
      .update({ ...form, logo_url: logoUrl })
      .eq('user_id', user.id)

    if (error) {
      notify(error.message, 'error')
    } else {
      notify('Settings saved')
      await refresh()
    }
    setSaving(false)
  }

  if (loading || !form) {
    return <p className="text-slate-400">Loading…</p>
  }

  return (
    <div>
      <h1 className="text-xl font-semibold text-slate-900">Settings</h1>
      <p className="mt-1 text-sm text-slate-500">Company profile used on your invoices and PDFs.</p>

      <form onSubmit={handleSubmit} className="mt-6 max-w-2xl space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Company profile</h2>
          <div className="mt-4 grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="text-sm font-medium text-slate-700">Company name</label>
              <input
                value={form.company_name}
                onChange={(e) => setForm({ ...form, company_name: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700">TRN (Tax Registration Number)</label>
              <input
                value={form.trn}
                onChange={(e) => setForm({ ...form, trn: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700">Currency</label>
              <input
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700">Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700">Phone</label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
              />
            </div>
            <div className="col-span-2">
              <label className="text-sm font-medium text-slate-700">Address</label>
              <textarea
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                rows={2}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
              />
            </div>
            <div className="col-span-2">
              <label className="text-sm font-medium text-slate-700">Logo</label>
              {settings?.logo_url && (
                <img src={settings.logo_url} alt="Company logo" className="mt-2 h-12 rounded border border-slate-200 object-contain p-1" />
              )}
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setLogoFile(e.target.files?.[0] ?? null)}
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-sm file:font-medium"
              />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Invoicing</h2>
          <div className="mt-4 grid grid-cols-3 gap-4">
            <div>
              <label className="text-sm font-medium text-slate-700">Invoice prefix</label>
              <input
                value={form.invoice_prefix}
                onChange={(e) => setForm({ ...form, invoice_prefix: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700">Next number</label>
              <input
                type="number"
                min={1}
                value={form.next_invoice_number}
                onChange={(e) => setForm({ ...form, next_invoice_number: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700">Default VAT rate (%)</label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={form.vat_rate}
                onChange={(e) => setForm({ ...form, vat_rate: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
              />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Bank details</h2>
          <p className="mt-1 text-xs text-slate-400">Shown on invoice PDFs so clients know how to pay you.</p>
          <div className="mt-4 grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium text-slate-700">Bank name</label>
              <input
                value={form.bank_name}
                onChange={(e) => setForm({ ...form, bank_name: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700">Account name</label>
              <input
                value={form.bank_account_name}
                onChange={(e) => setForm({ ...form, bank_account_name: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700">Account number</label>
              <input
                value={form.bank_account_number}
                onChange={(e) => setForm({ ...form, bank_account_number: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700">IBAN</label>
              <input
                value={form.bank_iban}
                onChange={(e) => setForm({ ...form, bank_iban: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
              />
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
        >
          {saving ? 'Saving…' : 'Save settings'}
        </button>
      </form>
    </div>
  )
}
