import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useToast } from '../context/ToastContext'
import { useCompanySettings } from '../lib/useCompanySettings'
import { formatDate, formatMoney, METHOD_LABELS } from '../lib/format'
import { RecordPaymentModal } from '../components/RecordPaymentModal'
import type { PaymentWithInvoice } from '../lib/types'

export function Payments() {
  const { notify } = useToast()
  const { settings } = useCompanySettings()
  const [payments, setPayments] = useState<PaymentWithInvoice[]>([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)

  async function load() {
    setLoading(true)
    const { data, error } = await supabase
      .from('payments')
      .select('*, invoice:invoices(*, client:clients(*))')
      .order('payment_date', { ascending: false })
    if (error) notify(error.message, 'error')
    setPayments((data as PaymentWithInvoice[]) ?? [])
    setLoading(false)
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function viewProof(path: string) {
    const { data, error } = await supabase.storage.from('payment-proofs').createSignedUrl(path, 120)
    if (error || !data) {
      notify(error?.message ?? 'Could not open proof', 'error')
      return
    }
    window.open(data.signedUrl, '_blank', 'noopener,noreferrer')
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Payments</h1>
          <p className="mt-1 text-sm text-slate-500">Track payments received against your invoices.</p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
        >
          Record payment
        </button>
      </div>

      <div className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium">Date</th>
              <th className="px-4 py-3 font-medium">Invoice</th>
              <th className="px-4 py-3 font-medium">Client</th>
              <th className="px-4 py-3 font-medium">Method</th>
              <th className="px-4 py-3 font-medium">Proof</th>
              <th className="px-4 py-3 text-right font-medium">Amount</th>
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
            {!loading && payments.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                  No payments recorded yet.
                </td>
              </tr>
            )}
            {payments.map((payment) => (
              <tr key={payment.id} className="hover:bg-slate-50">
                <td className="px-4 py-3 text-slate-600">{formatDate(payment.payment_date)}</td>
                <td className="px-4 py-3 font-medium text-slate-900">{payment.invoice?.invoice_number ?? '—'}</td>
                <td className="px-4 py-3 text-slate-600">{payment.invoice?.client?.name ?? '—'}</td>
                <td className="px-4 py-3 text-slate-600">{METHOD_LABELS[payment.method]}</td>
                <td className="px-4 py-3">
                  {payment.proof_path ? (
                    <button
                      onClick={() => void viewProof(payment.proof_path as string)}
                      className="text-brand-600 hover:text-brand-700"
                    >
                      View
                    </button>
                  ) : (
                    <span className="text-slate-300">—</span>
                  )}
                </td>
                <td className="px-4 py-3 text-right font-medium text-slate-900">
                  {formatMoney(payment.amount, settings?.currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showModal && (
        <RecordPaymentModal
          onClose={() => setShowModal(false)}
          onSaved={() => {
            setShowModal(false)
            void load()
          }}
        />
      )}
    </div>
  )
}
