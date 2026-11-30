CREATE TYPE finance."BankAccountStatus" AS ENUM ('ACTIVE', 'INACTIVE');
CREATE TYPE finance."BankReconciliationStatus" AS ENUM ('OPEN', 'COMPLETED');
CREATE TYPE finance."JournalEntryStatus" AS ENUM ('DRAFT', 'POSTED', 'VOID');
CREATE TYPE finance."BankLedgerSource" AS ENUM ('OPENING_BALANCE', 'GENERAL_JOURNAL', 'PAYMENT', 'ADJUSTMENT');
CREATE TYPE finance."BankStatementLineStatus" AS ENUM ('UNMATCHED', 'MATCHED');

ALTER TYPE finance."FinancialAuditAction" ADD VALUE IF NOT EXISTS 'BANK_POSTING_GROUP_CREATED';
ALTER TYPE finance."FinancialAuditAction" ADD VALUE IF NOT EXISTS 'BANK_ACCOUNT_CREATED';
ALTER TYPE finance."FinancialAuditAction" ADD VALUE IF NOT EXISTS 'BANK_JOURNAL_POSTED';
ALTER TYPE finance."FinancialAuditAction" ADD VALUE IF NOT EXISTS 'BANK_RECONCILIATION_CREATED';
ALTER TYPE finance."FinancialAuditAction" ADD VALUE IF NOT EXISTS 'BANK_RECONCILIATION_COMPLETED';
ALTER TABLE finance."Payment" ADD COLUMN IF NOT EXISTS "bankAccountId" TEXT;

CREATE TABLE finance."BankAccountPostingGroup" (
  "id" TEXT NOT NULL, "schoolId" TEXT NOT NULL, "code" TEXT NOT NULL,
  "name" TEXT NOT NULL, "cashAccountCode" TEXT NOT NULL,
  "bankChargesAccountCode" TEXT, "transferAccountCode" TEXT,
  "isActive" BOOLEAN NOT NULL DEFAULT true, "createdById" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "BankAccountPostingGroup_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "BankAccountPostingGroup_schoolId_code_key" ON finance."BankAccountPostingGroup"("schoolId", "code");
CREATE INDEX "BankAccountPostingGroup_schoolId_isActive_idx" ON finance."BankAccountPostingGroup"("schoolId", "isActive");

CREATE TABLE finance."BankAccount" (
  "id" TEXT NOT NULL, "schoolId" TEXT NOT NULL, "code" TEXT NOT NULL,
  "name" TEXT NOT NULL, "bankName" TEXT NOT NULL, "accountNumber" TEXT NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'TZS', "openingBalance" DECIMAL(18,2) NOT NULL DEFAULT 0,
  "postingGroupId" TEXT NOT NULL, "status" finance."BankAccountStatus" NOT NULL DEFAULT 'ACTIVE',
  "createdById" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "BankAccount_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "BankAccount_postingGroupId_fkey" FOREIGN KEY ("postingGroupId") REFERENCES finance."BankAccountPostingGroup"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "BankAccount_schoolId_code_key" ON finance."BankAccount"("schoolId", "code");
CREATE INDEX "BankAccount_schoolId_status_idx" ON finance."BankAccount"("schoolId", "status");

CREATE TABLE finance."BankReconciliation" (
  "id" TEXT NOT NULL, "schoolId" TEXT NOT NULL, "bankAccountId" TEXT NOT NULL,
  "statementDate" TIMESTAMP(3) NOT NULL, "statementEndingBalance" DECIMAL(18,2) NOT NULL,
  "bookBalance" DECIMAL(18,2) NOT NULL, "difference" DECIMAL(18,2) NOT NULL,
  "status" finance."BankReconciliationStatus" NOT NULL DEFAULT 'OPEN', "notes" TEXT,
  "createdById" TEXT NOT NULL, "completedById" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completedAt" TIMESTAMP(3), CONSTRAINT "BankReconciliation_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "BankReconciliation_bankAccountId_fkey" FOREIGN KEY ("bankAccountId") REFERENCES finance."BankAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "BankReconciliation_schoolId_bankAccountId_statementDate_idx" ON finance."BankReconciliation"("schoolId", "bankAccountId", "statementDate");

CREATE TABLE finance."GeneralJournalEntry" (
  "id" TEXT NOT NULL, "schoolId" TEXT NOT NULL, "journalNumber" TEXT NOT NULL,
  "entryDate" TIMESTAMP(3) NOT NULL, "description" TEXT NOT NULL,
  "debitAccountCode" TEXT NOT NULL, "creditAccountCode" TEXT NOT NULL,
  "amount" DECIMAL(18,2) NOT NULL, "bankAccountId" TEXT,
  "status" finance."JournalEntryStatus" NOT NULL DEFAULT 'DRAFT',
  "createdById" TEXT NOT NULL, "postedAt" TIMESTAMP(3), "postedById" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "GeneralJournalEntry_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "GeneralJournalEntry_bankAccountId_fkey" FOREIGN KEY ("bankAccountId") REFERENCES finance."BankAccount"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "GeneralJournalEntry_schoolId_entryDate_status_idx" ON finance."GeneralJournalEntry"("schoolId", "entryDate", "status");
CREATE INDEX "GeneralJournalEntry_schoolId_bankAccountId_idx" ON finance."GeneralJournalEntry"("schoolId", "bankAccountId");

ALTER TABLE finance."Payment" ADD CONSTRAINT "Payment_bankAccountId_fkey" FOREIGN KEY ("bankAccountId") REFERENCES finance."BankAccount"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE finance."BankLedgerEntry" (
  "id" TEXT NOT NULL, "schoolId" TEXT NOT NULL, "bankAccountId" TEXT NOT NULL,
  "transactionDate" TIMESTAMP(3) NOT NULL, "description" TEXT NOT NULL,
  "referenceNumber" TEXT, "amount" DECIMAL(18,2) NOT NULL,
  "source" finance."BankLedgerSource" NOT NULL, "journalEntryId" TEXT,
  "paymentId" TEXT, "reconciliationId" TEXT, "isReconciled" BOOLEAN NOT NULL DEFAULT false,
  "createdById" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BankLedgerEntry_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "BankLedgerEntry_bankAccountId_fkey" FOREIGN KEY ("bankAccountId") REFERENCES finance."BankAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "BankLedgerEntry_journalEntryId_fkey" FOREIGN KEY ("journalEntryId") REFERENCES finance."GeneralJournalEntry"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "BankLedgerEntry_reconciliationId_fkey" FOREIGN KEY ("reconciliationId") REFERENCES finance."BankReconciliation"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "BankLedgerEntry_journalEntryId_key" ON finance."BankLedgerEntry"("journalEntryId");
CREATE UNIQUE INDEX "BankLedgerEntry_paymentId_key" ON finance."BankLedgerEntry"("paymentId");
CREATE INDEX "BankLedgerEntry_schoolId_bankAccountId_transactionDate_idx" ON finance."BankLedgerEntry"("schoolId", "bankAccountId", "transactionDate");
CREATE INDEX "BankLedgerEntry_reconciliationId_isReconciled_idx" ON finance."BankLedgerEntry"("reconciliationId", "isReconciled");

CREATE TABLE finance."BankStatementLine" (
  "id" TEXT NOT NULL, "reconciliationId" TEXT NOT NULL, "transactionDate" TIMESTAMP(3) NOT NULL,
  "description" TEXT NOT NULL, "referenceNumber" TEXT, "amount" DECIMAL(18,2) NOT NULL,
  "status" finance."BankStatementLineStatus" NOT NULL DEFAULT 'UNMATCHED',
  "matchedLedgerEntryId" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BankStatementLine_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "BankStatementLine_reconciliationId_fkey" FOREIGN KEY ("reconciliationId") REFERENCES finance."BankReconciliation"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "BankStatementLine_matchedLedgerEntryId_fkey" FOREIGN KEY ("matchedLedgerEntryId") REFERENCES finance."BankLedgerEntry"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "BankStatementLine_matchedLedgerEntryId_key" ON finance."BankStatementLine"("matchedLedgerEntryId");
CREATE INDEX "BankStatementLine_reconciliationId_status_idx" ON finance."BankStatementLine"("reconciliationId", "status");
