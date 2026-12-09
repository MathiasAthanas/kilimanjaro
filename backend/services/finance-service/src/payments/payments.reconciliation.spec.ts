import { ApprovalStatus, InvoiceStatus, PaymentMethod, PaymentStatus, Prisma } from '../../generated/prisma';
import { PaymentsService } from './payments.service';

const officer = { id: 'officer', role: 'FINANCE', scope: 'SCHOOL', schoolIds: ['school-1'], activeSchoolId: 'school-1' } as any;
const reviewer = { id: 'reviewer', role: 'HEAD_OF_FINANCE', scope: 'GROUP', schoolIds: ['*'] } as any;
const invoice = {
  id: 'invoice-1', schoolId: 'school-1', studentId: 'student-1', invoiceNumber: 'INV1',
  status: InvoiceStatus.ISSUED, totalAmount: new Prisma.Decimal(100000),
  paidAmount: new Prisma.Decimal(0), outstandingBalance: new Prisma.Decimal(100000),
  dueDate: new Date('2027-01-01'), termId: 'term-1',
};
const base = { invoiceId: invoice.id, amount: '50000', payerName: 'Parent', paidAt: '2026-12-09', narration: 'Invoice 1 parent payment', bankAccountId: 'bank-1' };

function setup() {
  const tx: any = {
    payment: { create: jest.fn(async ({ data }) => ({ id: 'payment-1', ...data })), update: jest.fn(async ({ data }) => ({ id: 'payment-1', ...data })) },
    manualPaymentApproval: { create: jest.fn(), updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
    invoice: { findUnique: jest.fn().mockResolvedValue(invoice), update: jest.fn(async ({ data }) => ({ ...invoice, ...data })) },
    $queryRawUnsafe: jest.fn().mockResolvedValue([{ bankAccountId: 'bank-1' }]),
    $executeRawUnsafe: jest.fn(),
  };
  const prisma: any = {
    invoice: { findUnique: jest.fn().mockResolvedValue(invoice) },
    payment: { aggregate: jest.fn().mockResolvedValue({ _sum: { amount: null } }), findUnique: jest.fn() },
    manualPaymentApproval: { findUnique: jest.fn() },
    $queryRawUnsafe: jest.fn().mockResolvedValue([{ id: 'bank-1' }]),
    $transaction: jest.fn((run) => run(tx)),
  };
  const receipts: any = { issueFromPayment: jest.fn().mockResolvedValue({ receiptNumber: 'REC1' }) };
  const audit: any = { log: jest.fn() };
  const rabbit: any = { publish: jest.fn() };
  const numbers: any = { paymentNumber: jest.fn().mockResolvedValue('PAY1') };
  const service = new PaymentsService(prisma, {} as any, numbers, audit, rabbit, receipts, {} as any);
  return { service, prisma, tx };
}

describe('manual payment bank reconciliation', () => {
  it('requires a date, narration and same-school active bank account for cash too', async () => {
    const { service, prisma } = setup();
    await expect(service.cash({ ...base, paidAt: '' }, officer)).rejects.toThrow(/payment date/i);
    await expect(service.cash({ ...base, narration: '  ' }, officer)).rejects.toThrow(/narration/i);
    await expect(service.cash({ ...base, bankAccountId: '' }, officer)).rejects.toThrow(/bank account/i);
    prisma.$queryRawUnsafe.mockResolvedValueOnce([]);
    await expect(service.cash(base, officer)).rejects.toThrow(/not active for this school/i);
  });

  it('saves the selected bank and narration but keeps the entry out of the ledger until approval', async () => {
    const { service, tx } = setup();
    await service.cash({ ...base, notes: 'Counter note' }, officer);
    expect(tx.payment.create.mock.calls[0][0].data).toMatchObject({
      method: PaymentMethod.CASH, status: PaymentStatus.PENDING,
      notes: 'Invoice 1 parent payment\nCounter note',
    });
    expect(tx.$executeRawUnsafe.mock.calls[0]).toEqual(expect.arrayContaining(['bank-1', 'payment-1']));
    expect(tx.$executeRawUnsafe).toHaveBeenCalledTimes(1);
  });

  it('posts the approved payment once with statement date, narration and amount', async () => {
    const { service, prisma, tx } = setup();
    const payment = {
      id: 'payment-1', invoiceId: invoice.id, schoolId: invoice.schoolId, studentId: invoice.studentId,
      paymentNumber: 'PAY1', amount: new Prisma.Decimal(50000), method: PaymentMethod.CASH,
      status: PaymentStatus.PENDING, requiresApproval: true, paidAt: new Date(base.paidAt),
      notes: base.narration, referenceNumber: null,
    };
    prisma.payment.findUnique.mockResolvedValue(payment);
    prisma.manualPaymentApproval.findUnique.mockResolvedValue({ id: 'approval-1', paymentId: payment.id, payment, decision: null, requestedById: officer.id });
    tx.payment.update.mockResolvedValue({ ...payment, status: PaymentStatus.CONFIRMED, approvalStatus: ApprovalStatus.APPROVED });
    await service.approve('approval-1', reviewer);
    expect(tx.manualPaymentApproval.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'approval-1', paymentId: payment.id, decision: null } }));
    expect(tx.$executeRawUnsafe).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO finance."BankLedgerEntry"'),
      'school-1', 'bank-1', payment.paidAt, base.narration, 'PAY1', payment.amount, payment.id, reviewer.id,
    );
  });
});
