-- Discounts and waivers on a single fee line, re-activating fee structures, and deleting invoices.
ALTER TYPE finance."FinancialAuditAction" ADD VALUE IF NOT EXISTS 'FEE_STRUCTURE_ACTIVATED';
ALTER TYPE finance."FinancialAuditAction" ADD VALUE IF NOT EXISTS 'INVOICE_LINE_DISCOUNTED';
ALTER TYPE finance."FinancialAuditAction" ADD VALUE IF NOT EXISTS 'INVOICE_LINE_WAIVED';
ALTER TYPE finance."FinancialAuditAction" ADD VALUE IF NOT EXISTS 'INVOICE_DELETED';

ALTER TABLE finance."InvoiceLineItem"
  ADD COLUMN IF NOT EXISTS "discountAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "discountReason" TEXT,
  ADD COLUMN IF NOT EXISTS "waivedAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "waiverReason" TEXT,
  ADD COLUMN IF NOT EXISTS "waivedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "waivedById" TEXT;
