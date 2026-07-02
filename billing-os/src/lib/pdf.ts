import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import { formatDate, formatMoney, STATUS_LABELS } from './format'
import type { Client, CompanySettings, Invoice, InvoiceItem } from './types'

interface InvoicePdfInput {
  invoice: Invoice
  client: Client
  items: InvoiceItem[]
  company: CompanySettings | null
}

export function buildInvoicePdf({ invoice, client, items, company }: InvoicePdfInput): jsPDF {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const currency = company?.currency ?? 'AED'
  const marginX = 40

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(20)
  doc.text(company?.company_name || 'Your Company', marginX, 50)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(90)
  const issuerLines = [company?.address, company?.email, company?.phone, company?.trn ? `TRN: ${company.trn}` : null].filter(
    Boolean,
  ) as string[]
  doc.text(issuerLines, marginX, 68)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(24)
  doc.setTextColor(20)
  doc.text('INVOICE', 555, 50, { align: 'right' })
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.setTextColor(90)
  doc.text(`# ${invoice.invoice_number}`, 555, 68, { align: 'right' })
  doc.text(`Status: ${STATUS_LABELS[invoice.status] ?? invoice.status}`, 555, 82, { align: 'right' })

  const infoTop = 130
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(20)
  doc.text('Bill To', marginX, infoTop)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(90)
  const clientLines = [client.name, client.address, client.email, client.phone, client.trn ? `TRN: ${client.trn}` : null].filter(
    Boolean,
  ) as string[]
  doc.text(clientLines, marginX, infoTop + 16)

  doc.setFont('helvetica', 'bold')
  doc.setTextColor(20)
  doc.text('Issue Date', 400, infoTop)
  doc.text('Due Date', 480, infoTop)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(90)
  doc.text(formatDate(invoice.issue_date), 400, infoTop + 16)
  doc.text(formatDate(invoice.due_date), 480, infoTop + 16)

  autoTable(doc, {
    startY: infoTop + 60,
    margin: { left: marginX, right: marginX },
    head: [['Description', 'Qty', 'Unit Price', 'Amount']],
    body: items.map((item) => [
      item.description,
      item.quantity.toString(),
      formatMoney(item.unit_price, currency),
      formatMoney(item.amount, currency),
    ]),
    headStyles: { fillColor: [30, 41, 59] },
    styles: { fontSize: 9, cellPadding: 6 },
    columnStyles: {
      1: { halign: 'right', cellWidth: 50 },
      2: { halign: 'right', cellWidth: 90 },
      3: { halign: 'right', cellWidth: 90 },
    },
  })

  const finalY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 20
  const totalsX = 400
  doc.setFontSize(10)
  doc.setTextColor(90)
  doc.text('Subtotal', totalsX, finalY)
  doc.text(formatMoney(invoice.subtotal, currency), 555, finalY, { align: 'right' })
  doc.text(`VAT (${invoice.vat_rate}%)`, totalsX, finalY + 16)
  doc.text(formatMoney(invoice.vat_amount, currency), 555, finalY + 16, { align: 'right' })
  doc.setDrawColor(220)
  doc.line(totalsX, finalY + 24, 555, finalY + 24)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.setTextColor(20)
  doc.text('Total', totalsX, finalY + 42)
  doc.text(formatMoney(invoice.total, currency), 555, finalY + 42, { align: 'right' })

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(90)
  doc.text('Amount Paid', totalsX, finalY + 60)
  doc.text(formatMoney(invoice.amount_paid, currency), 555, finalY + 60, { align: 'right' })
  doc.setFont('helvetica', 'bold')
  doc.text('Balance Due', totalsX, finalY + 76)
  doc.text(formatMoney(invoice.total - invoice.amount_paid, currency), 555, finalY + 76, { align: 'right' })

  let noteY = finalY + 110
  if (invoice.notes) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.setTextColor(20)
    doc.text('Notes', marginX, noteY)
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(90)
    const wrapped = doc.splitTextToSize(invoice.notes, 515)
    doc.text(wrapped, marginX, noteY + 16)
    noteY += 16 + wrapped.length * 12
  }

  if (company?.bank_name || company?.bank_iban) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.setTextColor(20)
    doc.text('Payment Details', marginX, noteY + 20)
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(90)
    const bankLines = [
      company.bank_name ? `Bank: ${company.bank_name}` : null,
      company.bank_account_name ? `Account Name: ${company.bank_account_name}` : null,
      company.bank_account_number ? `Account No: ${company.bank_account_number}` : null,
      company.bank_iban ? `IBAN: ${company.bank_iban}` : null,
    ].filter(Boolean) as string[]
    doc.text(bankLines, marginX, noteY + 36)
  }

  return doc
}

export function downloadInvoicePdf(input: InvoicePdfInput): void {
  const doc = buildInvoicePdf(input)
  doc.save(`${input.invoice.invoice_number}.pdf`)
}
