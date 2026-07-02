export type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'partially_paid' | 'overdue' | 'cancelled'

export type PaymentMethod = 'bank_transfer' | 'cash' | 'card' | 'cheque' | 'other'

export interface CompanySettings {
  user_id: string
  company_name: string
  trn: string
  email: string
  phone: string
  address: string
  logo_url: string | null
  bank_name: string
  bank_account_name: string
  bank_account_number: string
  bank_iban: string
  currency: string
  vat_rate: number
  invoice_prefix: string
  next_invoice_number: number
  created_at: string
  updated_at: string
}

export interface Client {
  id: string
  user_id: string
  name: string
  email: string | null
  phone: string | null
  address: string | null
  trn: string | null
  notes: string | null
  created_at: string
  updated_at: string
}

export interface Invoice {
  id: string
  user_id: string
  client_id: string
  invoice_number: string
  issue_date: string
  due_date: string
  status: InvoiceStatus
  subtotal: number
  vat_rate: number
  vat_amount: number
  total: number
  amount_paid: number
  notes: string | null
  created_at: string
  updated_at: string
}

export interface InvoiceItem {
  id: string
  invoice_id: string
  user_id: string
  description: string
  quantity: number
  unit_price: number
  amount: number
  sort_order: number
}

export interface Payment {
  id: string
  user_id: string
  invoice_id: string
  amount: number
  payment_date: string
  method: PaymentMethod
  reference: string | null
  proof_path: string | null
  notes: string | null
  created_at: string
}

export interface InvoiceWithClient extends Invoice {
  client: Client
}

export interface PaymentWithInvoice extends Payment {
  invoice: Invoice & { client: Client }
}
