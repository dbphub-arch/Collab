import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useCompanySettings } from '../lib/useCompanySettings'
import { formatMoney } from '../lib/format'
import type { Client, InvoiceStatus } from '../lib/types'

interface LineItem {
  id: string
  description: string
  quantity: number
  unit_price: number
}

function newLineItem(): LineItem {
  return { id: crypto.randomUUID(), description: '', quantity: 1, unit_price: 0 }
}

function todayISO(): string {
  return new Date().toISOString().slice(0, 10)
}

function addDaysISO(days: number): string {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

export function InvoiceForm() {
  const { id } = useParams()
  const isEdit = Boolean(id)
  const navigate = useNavigate()
  const { user } = useAuth()
  const { notify } = useToast()
  const { settings } = useCompanySettings()

  const [clients, setClients] = useState<Client[]>([])
  const [clientId, setClientId] = useState('')
  const [invoiceNumber, setInvoiceNumber] = useState('')
  const [issueDate, setIssueDate] = useState(todayISO())
  const [dueDate, setDueDate] = useState(addDaysISO(14))
  const [status, setStatus] = useState<InvoiceStatus>('draft')
  const [vatRate, setVatRate] = useState(5)
  const [notes, setNotes] = useState('')
  const [items, setItems] = useState<LineItem[]>([newLineItem()])
  const [loading, setLoading] = useState(isEdit)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    void supabase
      .from('clients')
      .select('*')
      .order('name', { ascending: true })
      .then(({ data }) => setClients((data as Client[]) ?? []))
  }, [])

  useEffect(() => {
    if (!settings) return
    setVatRate(settings.vat_rate)
    if (!isEdit) {
      const padded = String(settings.next_invoice_number).padStart(4, '0')
      setInvoiceNumber(`${settings.invoice_prefix}${padded}`)
    }
  }, [settings, isEdit])

  useEffect(() => {
    if (!isEdit || !id) return

    async function loadInvoice() {
      const [{ data: invoice }, { data: invoiceItems }] = await Promise.all([
        supabase.from('invoices').select('*').eq('id', id).single(),
        supabase.from('invoice_items').select('*').eq('invoice_id', id).order('sort_order'),
      ])

      if (invoice) {
        setClientId(invoice.client_id)
        setInvoiceNumber(invoice.invoice_number)
        setIssueDate(invoice.issue_date)
        setDueDate(invoice.due_date)
        setStatus(invoice.status)
        setVatRate(Number(invoice.vat_rate))
        setNotes(invoice.notes ?? '')
      }
      if (invoiceItems && invoiceItems.length > 0) {
        setItems(
          invoiceItems.map((item) => ({
            id: item.id,
            description: item.description,
            quantity: Number(item.quantity),
            unit_price: Number(item.unit_price),
          })),
        )
      }
      setLoading(false)
    }

    void loadInvoice()
  }, [isEdit, id])

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0),
    [items],
  )
  const vatAmount = useMemo(() => (subtotal * vatRate) / 100, [subtotal, vatRate])
  const total = subtotal + vatAmount

  function updateItem(itemId: string, patch: Partial<LineItem>) {
    setItems((prev) => prev.map((item) => (item.id === itemId ? { ...item, ...patch } : item)))
  }

  function addItem() {
    setItems((prev) => [...prev, newLineItem()])
  }

  function removeItem(itemId: string) {
    setItems((prev) => (prev.length > 1 ? prev.filter((item) => item.id !== itemId) : prev))
  }

  async function handleSubmit(saveStatus: InvoiceStatus) {
    if (!user) return
    if (!clientId) {
      notify('Select a client', 'error')
      return
    }
    if (items.some((item) => !item.description.trim())) {
      notify('Every line item needs a description', 'error')
      return
    }

    setSaving(true)

    const invoicePayload = {
      user_id: user.id,
      client_id: clientId,
      invoice_number: invoiceNumber,
      issue_date: issueDate,
      due_date: dueDate,
      status: saveStatus,
      subtotal,
      vat_rate: vatRate,
      vat_amount: vatAmount,
      total,
      notes: notes || null,
    }

    let invoiceId = id

    if (isEdit && id) {
      const { error } = await supabase.from('invoices').update(invoicePayload).eq('id', id)
      if (error) {
        notify(error.message, 'error')
        setSaving(false)
        return
      }
      await supabase.from('invoice_items').delete().eq('invoice_id', id)
    } else {
      const { data, error } = await supabase.from('invoices').insert(invoicePayload).select('id').single()
      if (error || !data) {
        notify(error?.message ?? 'Could not create invoice', 'error')
        setSaving(false)
        return
      }
      invoiceId = data.id
      if (settings) {
        await supabase
          .from('company_settings')
          .update({ next_invoice_number: settings.next_invoice_number + 1 })
          .eq('user_id', user.id)
      }
    }

    const itemRows = items.map((item, index) => ({
      invoice_id: invoiceId,
      user_id: user.id,
      description: item.description,
      quantity: item.quantity,
      unit_price: item.unit_price,
      amount: item.quantity * item.unit_price,
      sort_order: index,
    }))

    const { error: itemsError } = await supabase.from('invoice_items').insert(itemRows)
    if (itemsError) {
      notify(itemsError.message, 'error')
      setSaving(false)
      return
    }

    notify(isEdit ? 'Invoice updated' : 'Invoice created')
    navigate(`/invoices/${invoiceId}`)
  }

  if (loading) {
    return <p className="text-slate-400">Loading…</p>
  }

  return (
    <div>
      <h1 className="text-xl font-semibold text-slate-900">{isEdit ? 'Edit invoice' : 'New invoice'}</h1>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium text-slate-700">Client *</label>
                <select
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
                >
                  <option value="">Select a client…</option>
                  {clients.map((client) => (
                    <option key={client.id} value={client.id}>
                      {client.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-sm font-medium text-slate-700">Invoice number</label>
                <input
                  value={invoiceNumber}
                  onChange={(e) => setInvoiceNumber(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-slate-700">Issue date</label>
                <input
                  type="date"
                  value={issueDate}
                  onChange={(e) => setIssueDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-slate-700">Due date</label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
                />
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">Line items</h2>
              <button onClick={addItem} className="text-sm font-medium text-brand-600 hover:text-brand-700">
                + Add item
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {items.map((item) => (
                <div key={item.id} className="grid grid-cols-12 items-start gap-2">
                  <input
                    value={item.description}
                    onChange={(e) => updateItem(item.id, { description: e.target.value })}
                    placeholder="Description"
                    className="col-span-6 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
                  />
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={item.quantity}
                    onChange={(e) => updateItem(item.id, { quantity: Number(e.target.value) })}
                    placeholder="Qty"
                    className="col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
                  />
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={item.unit_price}
                    onChange={(e) => updateItem(item.id, { unit_price: Number(e.target.value) })}
                    placeholder="Unit price"
                    className="col-span-3 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
                  />
                  <button
                    onClick={() => removeItem(item.id)}
                    className="col-span-1 rounded-lg py-2 text-sm font-medium text-red-500 hover:bg-red-50"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <label className="text-sm font-medium text-slate-700">Notes</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              placeholder="Payment terms, thank-you note, etc."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-slate-900">Summary</h2>
            <div className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>{formatMoney(subtotal, settings?.currency)}</span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span className="flex items-center gap-2">
                  VAT
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={vatRate}
                    onChange={(e) => setVatRate(Number(e.target.value))}
                    className="w-16 rounded-md border border-slate-300 px-2 py-1 text-xs"
                  />
                  %
                </span>
                <span>{formatMoney(vatAmount, settings?.currency)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-semibold text-slate-900">
                <span>Total</span>
                <span>{formatMoney(total, settings?.currency)}</span>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <label className="text-sm font-medium text-slate-700">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as InvoiceStatus)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            >
              <option value="draft">Draft</option>
              <option value="sent">Sent</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          <div className="space-y-2">
            <button
              onClick={() => void handleSubmit(status)}
              disabled={saving}
              className="w-full rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create invoice'}
            </button>
            <button
              onClick={() => navigate(-1)}
              className="w-full rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
