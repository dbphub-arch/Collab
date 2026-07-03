import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useToast } from '../context/ToastContext'
import { useCompanySettings } from '../lib/useCompanySettings'
import { formatDate, formatMoney } from '../lib/format'
import { StatusBadge } from '../components/StatusBadge'
import type { InvoiceWithClient } from '../lib/types'

export function Invoices() {
  const { notify } = useToast()
  const { settings } = useCompanySettings()
  const [invoices, setInvoices] = useState<InvoiceWithClient[]>([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState('all')

  useEffect(() => {
    async function load() {
      setLoading(true)
      const { data, error } = await supabase
        .from('invoices')
        .select('*, client:clients(*)')
        .order('issue_date', { ascending: false })
      if (error) notify(error.message, 'error')
      setInvoices((data as InvoiceWithClient[]) ?? [])
      setLoading(false)
    }
    void load()
  }, [notify])

  const filtered = statusFilter === 'all' ? invoices : invoices.filter((inv) => inv.status === statusFilter)

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Invoices</h1>
          <p className="mt-1 text-sm text-slate-500">Create, track and download client invoices.</p>
        </div>
        <Link
          to="/invoices/new"
          className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
        >
          New invoice
        </Link>
      </div>

      <div className="mt-6 flex gap-2">
        {['all', 'draft', 'sent', 'partially_paid', 'paid', 'overdue', 'cancelled'].map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${
              statusFilter === s ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {s.replace('_', ' ')}
          </button>
        ))}
      </div>

      <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium">Invoice</th>
              <th className="px-4 py-3 font-medium">Client</th>
              <th className="px-4 py-3 font-medium">Issue date</th>
              <th className="px-4 py-3 font-medium">Due date</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 text-right font-medium">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                  Loading…
                </td>
              </tr>
            )}
            {!loading && filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                  No invoices found.
                </td>
              </tr>
            )}
            {filtered.map((invoice) => (
              <tr key={invoice.id} className="hover:bg-slate-50">
                <td className="px-4 py-3">
                  <Link to={`/invoices/${invoice.id}`} className="font-medium text-brand-600 hover:text-brand-700">
                    {invoice.invoice_number}
                  </Link>
                </td>
                <td className="px-4 py-3 text-slate-600">{invoice.client?.name ?? '—'}</td>
                <td className="px-4 py-3 text-slate-600">{formatDate(invoice.issue_date)}</td>
                <td className="px-4 py-3 text-slate-600">{formatDate(invoice.due_date)}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={invoice.status} />
                </td>
                <td className="px-4 py-3 text-right font-medium text-slate-900">
                  {formatMoney(invoice.total, settings?.currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
