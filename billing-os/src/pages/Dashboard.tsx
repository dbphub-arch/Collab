import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useToast } from '../context/ToastContext'
import { useCompanySettings } from '../lib/useCompanySettings'
import { formatDate, formatMoney } from '../lib/format'
import { StatCard } from '../components/StatCard'
import { StatusBadge } from '../components/StatusBadge'
import type { InvoiceWithClient } from '../lib/types'

export function Dashboard() {
  const { notify } = useToast()
  const { settings } = useCompanySettings()
  const [invoices, setInvoices] = useState<InvoiceWithClient[]>([])
  const [clientCount, setClientCount] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      setLoading(true)
      const [{ data: invoiceData, error }, { count }] = await Promise.all([
        supabase.from('invoices').select('*, client:clients(*)').order('issue_date', { ascending: false }),
        supabase.from('clients').select('*', { count: 'exact', head: true }),
      ])
      if (error) notify(error.message, 'error')
      setInvoices((invoiceData as InvoiceWithClient[]) ?? [])
      setClientCount(count ?? 0)
      setLoading(false)
    }
    void load()
  }, [notify])

  const stats = useMemo(() => {
    const active = invoices.filter((inv) => inv.status !== 'cancelled')
    const totalInvoiced = active.reduce((sum, inv) => sum + inv.total, 0)
    const totalPaid = active.reduce((sum, inv) => sum + inv.amount_paid, 0)
    const outstanding = totalInvoiced - totalPaid
    const vatCollected = active
      .filter((inv) => inv.status === 'paid' || inv.status === 'partially_paid')
      .reduce((sum, inv) => sum + (inv.vat_amount * (inv.amount_paid / (inv.total || 1))), 0)
    const overdueCount = active.filter((inv) => inv.status === 'overdue').length

    return { totalInvoiced, totalPaid, outstanding, vatCollected, overdueCount }
  }, [invoices])

  const recent = invoices.slice(0, 6)

  return (
    <div>
      <h1 className="text-xl font-semibold text-slate-900">Dashboard</h1>
      <p className="mt-1 text-sm text-slate-500">Overview of your invoicing and payments.</p>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total invoiced" value={formatMoney(stats.totalInvoiced, settings?.currency)} />
        <StatCard
          label="Total collected"
          value={formatMoney(stats.totalPaid, settings?.currency)}
          tone="positive"
        />
        <StatCard
          label="Outstanding"
          value={formatMoney(stats.outstanding, settings?.currency)}
          tone={stats.outstanding > 0 ? 'warning' : 'default'}
          hint={stats.overdueCount > 0 ? `${stats.overdueCount} overdue` : undefined}
        />
        <StatCard label="VAT collected (5%)" value={formatMoney(stats.vatCollected, settings?.currency)} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StatCard label="Clients" value={String(clientCount)} />
        <StatCard label="Invoices" value={String(invoices.length)} />
      </div>

      <div className="mt-8">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">Recent invoices</h2>
          <Link to="/invoices" className="text-sm font-medium text-brand-600 hover:text-brand-700">
            View all
          </Link>
        </div>
        <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Invoice</th>
                <th className="px-4 py-3 font-medium">Client</th>
                <th className="px-4 py-3 font-medium">Due date</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                    Loading…
                  </td>
                </tr>
              )}
              {!loading && recent.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                    No invoices yet.{' '}
                    <Link to="/invoices/new" className="text-brand-600 hover:text-brand-700">
                      Create your first invoice
                    </Link>
                  </td>
                </tr>
              )}
              {recent.map((invoice) => (
                <tr key={invoice.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <Link to={`/invoices/${invoice.id}`} className="font-medium text-brand-600 hover:text-brand-700">
                      {invoice.invoice_number}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{invoice.client?.name ?? '—'}</td>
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
    </div>
  )
}
