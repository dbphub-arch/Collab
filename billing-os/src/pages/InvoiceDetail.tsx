import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useToast } from '../context/ToastContext'
import { useCompanySettings } from '../lib/useCompanySettings'
import { formatDate, formatMoney, METHOD_LABELS } from '../lib/format'
import { StatusBadge } from '../components/StatusBadge'
import { downloadInvoicePdf } from '../lib/pdf'
import { RecordPaymentModal } from '../components/RecordPaymentModal'
import type { Client, Invoice, InvoiceItem, Payment } from '../lib/types'

export function InvoiceDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { notify } = useToast()
  const { settings } = useCompanySettings()

  const [invoice, setInvoice] = useState<Invoice | null>(null)
  const [client, setClient] = useState<Client | null>(null)
  const [items, setItems] = useState<InvoiceItem[]>([])
  const [payments, setPayments] = useState<Payment[]>([])
  const [loading, setLoading] = useState(true)
  const [showPaymentModal, setShowPaymentModal] = useState(false)

  async function load() {
    if (!id) return
    setLoading(true)
    const [{ data: invoiceData }, { data: itemsData }, { data: paymentsData }] = await Promise.all([
      supabase.from('invoices').select('*, client:clients(*)').eq('id', id).single(),
      supabase.from('invoice_items').select('*').eq('invoice_id', id).order('sort_order'),
      supabase.from('payments').select('*').eq('invoice_id', id).order('payment_date', { ascending: false }),
    ])

    if (invoiceData) {
      const { client: clientData, ...invoiceFields } = invoiceData as Invoice & { client: Client }
      setInvoice(invoiceFields)
      setClient(clientData)
    }
    setItems((itemsData as InvoiceItem[]) ?? [])
    setPayments((paymentsData as Payment[]) ?? [])
    setLoading(false)
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  async function handleDelete() {
    if (!invoice) return
    if (!confirm(`Delete invoice ${invoice.invoice_number}? This cannot be undone.`)) return
    const { error } = await supabase.from('invoices').delete().eq('id', invoice.id)
    if (error) {
      notify(error.message, 'error')
    } else {
      notify('Invoice deleted')
      navigate('/invoices')
    }
  }

  async function markAsSent() {
    if (!invoice) return
    const { error } = await supabase.from('invoices').update({ status: 'sent' }).eq('id', invoice.id)
    if (error) {
      notify(error.message, 'error')
    } else {
      notify('Invoice marked as sent')
      await load()
    }
  }

  if (loading || !invoice || !client) {
    return <p className="text-slate-400">Loading…</p>
  }

  const balanceDue = invoice.total - invoice.amount_paid

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-semibold text-slate-900">{invoice.invoice_number}</h1>
            <StatusBadge status={invoice.status} />
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Issued {formatDate(invoice.issue_date)} · Due {formatDate(invoice.due_date)}
          </p>
        </div>
        <div className="flex gap-2">
          {invoice.status === 'draft' && (
            <button
              onClick={() => void markAsSent()}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Mark as sent
            </button>
          )}
          <button
            onClick={() => downloadInvoicePdf({ invoice, client, items, company: settings })}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Download PDF
          </button>
          <Link
            to={`/invoices/${invoice.id}/edit`}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Edit
          </Link>
          <button
            onClick={() => void handleDelete()}
            className="rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
          >
            Delete
          </button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Bill to</p>
            <p className="mt-1 font-medium text-slate-900">{client.name}</p>
            {client.address && <p className="text-sm text-slate-500">{client.address}</p>}
            {client.email && <p className="text-sm text-slate-500">{client.email}</p>}
            {client.trn && <p className="text-sm text-slate-500">TRN: {client.trn}</p>}
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Description</th>
                  <th className="px-4 py-3 text-right font-medium">Qty</th>
                  <th className="px-4 py-3 text-right font-medium">Unit price</th>
                  <th className="px-4 py-3 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-4 py-3 text-slate-900">{item.description}</td>
                    <td className="px-4 py-3 text-right text-slate-600">{item.quantity}</td>
                    <td className="px-4 py-3 text-right text-slate-600">
                      {formatMoney(item.unit_price, settings?.currency)}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-slate-900">
                      {formatMoney(item.amount, settings?.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {invoice.notes && (
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Notes</p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{invoice.notes}</p>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">Payments</h2>
              <button
                onClick={() => setShowPaymentModal(true)}
                className="text-sm font-medium text-brand-600 hover:text-brand-700"
              >
                + Record payment
              </button>
            </div>
            <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-medium">Date</th>
                    <th className="px-4 py-3 font-medium">Method</th>
                    <th className="px-4 py-3 font-medium">Reference</th>
                    <th className="px-4 py-3 text-right font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payments.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-4 py-6 text-center text-slate-400">
                        No payments recorded yet.
                      </td>
                    </tr>
                  )}
                  {payments.map((payment) => (
                    <tr key={payment.id}>
                      <td className="px-4 py-3 text-slate-600">{formatDate(payment.payment_date)}</td>
                      <td className="px-4 py-3 text-slate-600">{METHOD_LABELS[payment.method]}</td>
                      <td className="px-4 py-3 text-slate-600">{payment.reference || '—'}</td>
                      <td className="px-4 py-3 text-right font-medium text-slate-900">
                        {formatMoney(payment.amount, settings?.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-slate-900">Summary</h2>
            <div className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>{formatMoney(invoice.subtotal, settings?.currency)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>VAT ({invoice.vat_rate}%)</span>
                <span>{formatMoney(invoice.vat_amount, settings?.currency)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 font-semibold text-slate-900">
                <span>Total</span>
                <span>{formatMoney(invoice.total, settings?.currency)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Paid</span>
                <span>{formatMoney(invoice.amount_paid, settings?.currency)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 font-semibold text-slate-900">
                <span>Balance due</span>
                <span className={balanceDue > 0 ? 'text-amber-600' : 'text-emerald-600'}>
                  {formatMoney(balanceDue, settings?.currency)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {showPaymentModal && (
        <RecordPaymentModal
          invoiceId={invoice.id}
          maxAmount={balanceDue > 0 ? balanceDue : undefined}
          onClose={() => setShowPaymentModal(false)}
          onSaved={() => {
            setShowPaymentModal(false)
            void load()
          }}
        />
      )}
    </div>
  )
}
