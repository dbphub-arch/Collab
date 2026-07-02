import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { formatMoney } from '../lib/format'
import { Modal } from './Modal'
import type { InvoiceWithClient, PaymentMethod } from '../lib/types'

interface RecordPaymentModalProps {
  invoiceId?: string
  maxAmount?: number
  onClose: () => void
  onSaved: () => void
}

function todayISO(): string {
  return new Date().toISOString().slice(0, 10)
}

export function RecordPaymentModal({ invoiceId, maxAmount, onClose, onSaved }: RecordPaymentModalProps) {
  const { user } = useAuth()
  const { notify } = useToast()

  const [openInvoices, setOpenInvoices] = useState<InvoiceWithClient[]>([])
  const [selectedInvoiceId, setSelectedInvoiceId] = useState(invoiceId ?? '')
  const [amount, setAmount] = useState(maxAmount ? String(maxAmount) : '')
  const [paymentDate, setPaymentDate] = useState(todayISO())
  const [method, setMethod] = useState<PaymentMethod>('bank_transfer')
  const [reference, setReference] = useState('')
  const [notes, setNotes] = useState('')
  const [proofFile, setProofFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (invoiceId) return
    void supabase
      .from('invoices')
      .select('*, client:clients(*)')
      .in('status', ['sent', 'partially_paid', 'overdue'])
      .order('due_date', { ascending: true })
      .then(({ data }) => setOpenInvoices((data as InvoiceWithClient[]) ?? []))
  }, [invoiceId])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!user) return
    if (!selectedInvoiceId) {
      notify('Select an invoice', 'error')
      return
    }
    const numericAmount = Number(amount)
    if (!numericAmount || numericAmount <= 0) {
      notify('Enter a valid amount', 'error')
      return
    }

    setSaving(true)

    let proofPath: string | null = null
    if (proofFile) {
      const ext = proofFile.name.split('.').pop()
      const path = `${user.id}/${selectedInvoiceId}/${crypto.randomUUID()}.${ext}`
      const { error: uploadError } = await supabase.storage.from('payment-proofs').upload(path, proofFile)
      if (uploadError) {
        notify(`Proof upload failed: ${uploadError.message}`, 'error')
        setSaving(false)
        return
      }
      proofPath = path
    }

    const { error } = await supabase.from('payments').insert({
      user_id: user.id,
      invoice_id: selectedInvoiceId,
      amount: numericAmount,
      payment_date: paymentDate,
      method,
      reference: reference || null,
      notes: notes || null,
      proof_path: proofPath,
    })

    if (error) {
      notify(error.message, 'error')
      setSaving(false)
      return
    }

    notify('Payment recorded')
    onSaved()
  }

  return (
    <Modal title="Record payment" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {!invoiceId && (
          <div>
            <label className="text-sm font-medium text-slate-700">Invoice *</label>
            <select
              required
              value={selectedInvoiceId}
              onChange={(e) => setSelectedInvoiceId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            >
              <option value="">Select an invoice…</option>
              {openInvoices.map((inv) => (
                <option key={inv.id} value={inv.id}>
                  {inv.invoice_number} · {inv.client?.name} · {formatMoney(inv.total - inv.amount_paid)} due
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-sm font-medium text-slate-700">Amount *</label>
            <input
              type="number"
              required
              min={0.01}
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
          </div>
          <div>
            <label className="text-sm font-medium text-slate-700">Date</label>
            <input
              type="date"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-sm font-medium text-slate-700">Method</label>
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value as PaymentMethod)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            >
              <option value="bank_transfer">Bank Transfer</option>
              <option value="cash">Cash</option>
              <option value="card">Card</option>
              <option value="cheque">Cheque</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div>
            <label className="text-sm font-medium text-slate-700">Reference</label>
            <input
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="Transaction ID"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
          </div>
        </div>

        <div>
          <label className="text-sm font-medium text-slate-700">Payment proof</label>
          <input
            type="file"
            accept="image/*,application/pdf"
            onChange={(e) => setProofFile(e.target.files?.[0] ?? null)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-sm file:font-medium"
          />
          <p className="mt-1 text-xs text-slate-400">Upload a receipt, bank transfer slip, or screenshot.</p>
        </div>

        <div>
          <label className="text-sm font-medium text-slate-700">Notes</label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
          >
            {saving ? 'Saving…' : 'Record payment'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
