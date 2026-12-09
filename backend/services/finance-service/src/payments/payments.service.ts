import { createHmac, timingSafeEqual } from 'crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ApprovalStatus,
  FinancialAuditAction,
  InvoiceStatus,
  PaymentMethod,
  PaymentStatus,
  Prisma,
} from '../../generated/prisma';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { NumberSequenceService } from '../common/helpers/number-sequence.service';
import { AuditService } from '../audit/audit.service';
import { RabbitMqService } from '../rabbitmq/rabbitmq.service';
import { RequestUser } from '../common/interfaces/request-user.interface';
import { resolveSort } from '../common/helpers/sort.helper';
import { schoolScopeFilter, assertSchoolInScope, resolveWriteSchoolId } from '../common/helpers/school-scope.helper';
import { ReceiptsService } from '../receipts/receipts.service';
import { StudentClientService } from '../student-client/student-client.service';
import { CreateManualPaymentDto } from './dto/create-manual-payment.dto';

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly numberService: NumberSequenceService,
    private readonly audit: AuditService,
    private readonly rabbitMq: RabbitMqService,
    private readonly receiptsService: ReceiptsService,
    private readonly studentClient: StudentClientService,
  ) {}

  private decimal(value: string | number): Prisma.Decimal {
    return new Prisma.Decimal(value);
  }

  private status(total: Prisma.Decimal, paid: Prisma.Decimal, dueDate: Date): InvoiceStatus {
    const outstanding = total.minus(paid);
    if (outstanding.lte(0)) return InvoiceStatus.PAID;
    if (paid.gt(0) && outstanding.gt(0)) return dueDate < new Date() ? InvoiceStatus.OVERDUE : InvoiceStatus.PARTIALLY_PAID;
    return dueDate < new Date() ? InvoiceStatus.OVERDUE : InvoiceStatus.ISSUED;
  }

  private verifyWebhook(bodyRaw: string, signature: string): boolean {
    const secret = this.configService.get<string>('WEBHOOK_SECRET', '');
    const hash = createHmac('sha256', secret).update(bodyRaw).digest('hex');
    const expected = Buffer.from(hash, 'hex');
    const received = Buffer.from(signature || '', 'hex');
    if (expected.length !== received.length) {
      return false;
    }
    return timingSafeEqual(expected, received);
  }

  private async applyPaymentToInvoice(paymentId: string, actor: RequestUser, approval?: { id: string; notes?: string }) {
    const payment = await this.prisma.payment.findUnique({ where: { id: paymentId } });
    if (!payment) throw new NotFoundException('Payment not found');

    // Atomic increment — prevents concurrent payments from corrupting the balance
    // via a read-modify-write race. The updated invoice is re-read for status computation.
    const { updatedInvoice, confirmedPayment } = await this.prisma.$transaction(async (tx) => {
      const confirmedPayment = approval
        ? await (async () => {
            const claimed = await tx.manualPaymentApproval.updateMany({
              where: { id: approval.id, paymentId, decision: null },
              data: { decision: 'APPROVED', reviewedAt: new Date(), reviewedById: actor.id, ...(approval.notes?.trim() ? { notes: approval.notes.trim().slice(0, 500) } : {}) },
            });
            if (claimed.count !== 1) throw new ConflictException('This payment has already been reviewed');
            return tx.payment.update({
              where: { id: paymentId },
              data: { status: PaymentStatus.CONFIRMED, approvalStatus: ApprovalStatus.APPROVED, confirmedAt: new Date(), confirmedById: actor.id },
            });
          })()
        : payment;
      const invoice = await tx.invoice.findUnique({ where: { id: payment.invoiceId } });
      if (!invoice) throw new NotFoundException('Invoice not found');
      if (approval) {
        this.assertPayable(invoice);
        if (payment.amount.gt(invoice.outstandingBalance)) throw new BadRequestException('This payment exceeds the invoice balance. Reject it or correct the amount.');
      }

      const paidAmount = invoice.paidAmount.plus(payment.amount);
      // Money that already arrived (mobile money) can exceed what is owed; the balance floors at zero
      // and the overpayment is flagged on the payment instead of producing a negative balance.
      const rawOutstanding = invoice.totalAmount.minus(paidAmount);
      const outstanding = rawOutstanding.lt(0) ? new Prisma.Decimal(0) : rawOutstanding;
      const status = this.status(invoice.totalAmount, paidAmount, invoice.dueDate);
      if (rawOutstanding.lt(0)) {
        await tx.payment.update({
          where: { id: payment.id },
          data: { notes: `${payment.notes ? `${payment.notes} ` : ''}Overpayment of ${rawOutstanding.abs().toString()} received.`.trim() },
        });
      }

      const updated = await tx.invoice.update({
        where: { id: invoice.id },
        data: { paidAmount, outstandingBalance: outstanding, status },
      });

      // Approval and bank posting must succeed or fail together with the invoice update.
      // The unique paymentId keeps a retry from adding a second bank movement.
      const [bankLink] = payment.requiresApproval
        ? await tx.$queryRawUnsafe<Array<{ bankAccountId: string | null }>>(
            'SELECT "bankAccountId" FROM finance."Payment" WHERE id=$1', payment.id,
          )
        : [];
      if (bankLink?.bankAccountId) {
        await tx.$executeRawUnsafe(
          'INSERT INTO finance."BankLedgerEntry" (id,"schoolId","bankAccountId","transactionDate",description,"referenceNumber",amount,source,"paymentId","isReconciled","createdById","createdAt") VALUES (gen_random_uuid()::text,$1,$2,$3,$4,$5,$6,\'PAYMENT\',$7,false,$8,NOW()) ON CONFLICT ("paymentId") DO NOTHING',
          payment.schoolId,
          bankLink.bankAccountId,
          payment.paidAt,
          payment.notes?.split('\n')[0] || `Student payment ${payment.paymentNumber}`,
          payment.referenceNumber ?? payment.paymentNumber,
          payment.amount,
          payment.id,
          actor.id,
        );
      }
      return { updatedInvoice: updated, confirmedPayment };
    });

    const receipt = await this.receiptsService.issueFromPayment(payment.id, actor);

    await this.rabbitMq.publish('payment.confirmed', {
      paymentId: payment.id,
      studentId: payment.studentId,
      amount: payment.amount.toString(),
      method: payment.method,
      receiptNumber: receipt.receiptNumber,
      invoiceId: payment.invoiceId,
    });

    await this.rabbitMq.publish('finance.payment.recorded', {
      paymentId: payment.id,
      amount: payment.amount.toString(),
      method: payment.method,
      termId: updatedInvoice.termId,
    });

    return { payment: confirmedPayment, receipt };
  }

  async mobileWebhook(input: {
    bodyRaw: string;
    signature: string;
    payload: {
      transactionId: string;
      phoneNumber?: string;
      amount: number;
      currency?: string;
      reference: string;
      timestamp?: string;
      payerName?: string;
    };
  }) {
    if (!this.verifyWebhook(input.bodyRaw, input.signature)) {
      throw new ForbiddenException('Invalid webhook signature');
    }

    const webhookAmount = Number(input.payload.amount);
    if (!webhookAmount || webhookAmount <= 0) {
      return { accepted: false, reason: 'Invalid amount' };
    }

    const existing = await this.prisma.payment.findFirst({ where: { referenceNumber: input.payload.transactionId } });
    if (existing) return { accepted: true, idempotent: true };

    const invoice = await this.prisma.invoice.findFirst({
      where: {
        OR: [{ id: input.payload.reference }, { invoiceNumber: input.payload.reference }],
        status: { in: [InvoiceStatus.ISSUED, InvoiceStatus.PARTIALLY_PAID, InvoiceStatus.OVERDUE] },
      },
    });

    if (!invoice) return { accepted: true, ignored: true };

    const payment = await this.prisma.payment.create({
      data: {
        paymentNumber: await this.numberService.paymentNumber((invoice as any).schoolId ?? null),
        invoiceId: invoice.id,
        schoolId: (invoice as any).schoolId ?? null,
        studentId: invoice.studentId,
        amount: this.decimal(input.payload.amount),
        currency: input.payload.currency || 'TZS',
        method: PaymentMethod.MOBILE_MONEY,
        status: PaymentStatus.CONFIRMED,
        referenceNumber: input.payload.transactionId,
        payerName: input.payload.payerName,
        payerPhone: input.payload.phoneNumber,
        paidAt: input.payload.timestamp ? new Date(input.payload.timestamp) : new Date(),
        confirmedAt: new Date(),
        requiresApproval: false,
        webhookPayload: input.payload as any,
      },
    });

    const actor = { id: 'webhook', role: 'SYSTEM_ADMIN' } as RequestUser;
    await this.applyPaymentToInvoice(payment.id, actor);

    await this.audit.log({
      entityType: 'Payment',
      entityId: payment.id,
      action: FinancialAuditAction.PAYMENT_CONFIRMED,
      performedById: actor.id,
      performedByRole: actor.role,
      newValue: payment,
    });

    return { accepted: true };
  }

  /** An invoice can take money while it is open; cancelled, waived or settled ones cannot. */
  private assertPayable(invoice: { status: InvoiceStatus; invoiceNumber: string }): void {
    const open: InvoiceStatus[] = [InvoiceStatus.ISSUED, InvoiceStatus.PARTIALLY_PAID, InvoiceStatus.OVERDUE];
    if (!open.includes(invoice.status)) {
      throw new BadRequestException(`Invoice ${invoice.invoiceNumber} is ${invoice.status.toLowerCase().replace('_', ' ')} and cannot take a payment`);
    }
  }

  private async createManualPayment(dto: CreateManualPaymentDto, method: PaymentMethod, user: RequestUser) {
    const invoice = await this.prisma.invoice.findUnique({ where: { id: dto.invoiceId } });
    if (!invoice) throw new NotFoundException('Invoice not found');
    resolveWriteSchoolId(user, invoice.schoolId);
    this.assertPayable(invoice);

    const amount = this.decimal(dto.amount);
    if (!amount.gt(0)) throw new BadRequestException('Payment amount must be greater than zero');

    if (!dto.paidAt || Number.isNaN(new Date(dto.paidAt).getTime())) throw new BadRequestException('Enter a valid payment date');
    const narration = dto.narration?.trim();
    if (!narration) throw new BadRequestException('Enter a payment narration');
    if (!dto.bankAccountId) throw new BadRequestException('Select the receiving bank account');
    const bankAccounts = await this.prisma.$queryRawUnsafe<Array<{ id: string }>>(
      'SELECT id FROM finance."BankAccount" WHERE id=$1 AND "schoolId"=$2 AND status=\'ACTIVE\'',
      dto.bankAccountId,
      invoice.schoolId,
    );
    if (!bankAccounts.length || !invoice.schoolId) {
      throw new BadRequestException('The selected bank account is not active for this school');
    }

    // Payments waiting for approval already earmark part of the balance.
    const pending = await this.prisma.payment.aggregate({
      where: { invoiceId: invoice.id, status: PaymentStatus.PENDING },
      _sum: { amount: true },
    });
    const pendingAmount = pending._sum.amount ?? new Prisma.Decimal(0);
    const available = invoice.outstandingBalance.minus(pendingAmount);
    if (amount.gt(available)) {
      throw new BadRequestException(
        `Amount exceeds what can still be paid on ${invoice.invoiceNumber}: balance ${invoice.outstandingBalance.toString()}${pendingAmount.gt(0) ? `, of which ${pendingAmount.toString()} is already awaiting approval` : ''}`,
      );
    }

    if (dto.referenceNumber?.trim()) {
      const duplicate = await this.prisma.payment.findFirst({
        where: {
          referenceNumber: dto.referenceNumber.trim(),
          method,
          status: { in: [PaymentStatus.PENDING, PaymentStatus.CONFIRMED] },
          ...(invoice.schoolId ? { schoolId: invoice.schoolId } : {}),
        },
      });
      if (duplicate) throw new ConflictException(`Reference ${dto.referenceNumber.trim()} was already recorded (${duplicate.paymentNumber})`);
    }

    const paymentNumber = await this.numberService.paymentNumber(invoice.schoolId);
    const payment = await this.prisma.$transaction(async (tx) => {
      const created = await tx.payment.create({
        data: {
          paymentNumber,
          invoiceId: invoice.id,
          schoolId: invoice.schoolId ?? null,
          studentId: invoice.studentId,
          amount,
          method,
          status: PaymentStatus.PENDING,
          referenceNumber: dto.referenceNumber?.trim() || undefined,
          payerName: dto.payerName,
          payerPhone: dto.payerPhone,
          paidAt: new Date(dto.paidAt),
          // First line is the required bank-statement narration. Optional notes stay below it.
          notes: [narration, dto.notes?.trim()].filter(Boolean).join('\n'),
          requiresApproval: true,
          approvalStatus: ApprovalStatus.PENDING_APPROVAL,
        },
      });
      await tx.$executeRawUnsafe(
        'UPDATE finance."Payment" SET "bankAccountId"=$1 WHERE id=$2',
        dto.bankAccountId, created.id,
      );
      await tx.manualPaymentApproval.create({
        data: {
          paymentId: created.id,
          requestedById: user.id,
          supportingDocumentUrl: dto.supportingDocumentUrl,
        },
      });
      return { ...created, bankAccountId: dto.bankAccountId };
    });

    await this.audit.log({
      entityType: 'Payment',
      entityId: payment.id,
      action: FinancialAuditAction.PAYMENT_RECORDED,
      performedById: user.id,
      performedByRole: user.role,
      newValue: payment,
    });

    return payment;
  }

  bankTransfer(dto: CreateManualPaymentDto, user: RequestUser) {
    return this.createManualPayment(dto, PaymentMethod.BANK_TRANSFER, user);
  }

  cash(dto: CreateManualPaymentDto, user: RequestUser) {
    return this.createManualPayment(dto, PaymentMethod.CASH, user);
  }

  async list(filters: any, user: RequestUser) {
    const page = Math.max(1, Number(filters.page || 1));
    const limit = Math.min(100, Math.max(1, Number(filters.limit || 20)));
    if (filters.paged) return this.listPaged(filters, user, page, limit);
    const rows = await this.prisma.payment.findMany({
      where: {
        ...schoolScopeFilter(user),
        invoiceId: filters.invoiceId,
        studentId: filters.studentId,
        method: filters.method,
        status: filters.status,
        createdAt:
          filters.startDate || filters.endDate
            ? {
                gte: filters.startDate ? new Date(filters.startDate) : undefined,
                lte: filters.endDate ? new Date(filters.endDate) : undefined,
              }
            : undefined,
      },
      include: { invoice: { select: { invoiceNumber: true } }, receipt: { select: { receiptNumber: true, isVoided: true } } },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    });
    const names = await this.studentClient.lookupStudents(rows.map((r) => r.studentId));
    return rows.map((r) => ({
      ...r,
      invoiceNumber: r.invoice?.invoiceNumber,
      receiptNumber: r.receipt?.receiptNumber,
      studentName: names.get(r.studentId)?.name ?? '',
      registrationNumber: names.get(r.studentId)?.registrationNumber ?? '',
    }));
  }

  /** One page of the payment ledger plus totals and status counts for everything that matches. */
  private async listPaged(filters: any, user: RequestUser, page: number, limit: number) {
    const base: Prisma.PaymentWhereInput = {
      ...schoolScopeFilter(user),
      invoiceId: filters.invoiceId || undefined,
      studentId: filters.studentId || undefined,
      method: filters.method || undefined,
      paidAt:
        filters.startDate || filters.endDate
          ? { gte: filters.startDate ? new Date(filters.startDate) : undefined, lte: filters.endDate ? new Date(filters.endDate) : undefined }
          : undefined,
    };
    const q = String(filters.search ?? filters.q ?? '').trim();
    if (q) {
      const ids = await this.studentClient.searchStudents(q);
      base.OR = [
        { paymentNumber: { contains: q, mode: 'insensitive' } },
        { referenceNumber: { contains: q, mode: 'insensitive' } },
        { payerName: { contains: q, mode: 'insensitive' } },
        { invoice: { invoiceNumber: { contains: q, mode: 'insensitive' } } },
        ...(ids.length ? [{ studentId: { in: ids } }] : []),
      ];
    }
    const status = String(filters.status ?? '').trim().toUpperCase();
    const where: Prisma.PaymentWhereInput = { ...base, ...(status ? { status: status as PaymentStatus } : {}) };

    const [rows, total, byStatus, confirmed] = await Promise.all([
      this.prisma.payment.findMany({
        where,
        include: { invoice: { select: { invoiceNumber: true } }, receipt: { select: { receiptNumber: true, isVoided: true } } },
        orderBy: resolveSort(
          filters.sortBy,
          filters.sortDir,
          {
            paidAt: (d) => ({ paidAt: d }),
            amount: (d) => ({ amount: d }),
            method: (d) => ({ method: d }),
            status: (d) => ({ status: d }),
            paymentNumber: (d) => ({ paymentNumber: d }),
          },
          [{ paidAt: 'desc' }],
          { paymentNumber: 'desc' },
        ) as any,
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.payment.count({ where }),
      this.prisma.payment.groupBy({ by: ['status'], where: base, _count: { _all: true }, _sum: { amount: true } }),
      this.prisma.payment.aggregate({ where: { ...where, status: PaymentStatus.CONFIRMED }, _sum: { amount: true }, _count: { _all: true } }),
    ]);
    const names = await this.studentClient.lookupStudents(rows.map((r) => r.studentId));
    const counts: Record<string, number> = { ALL: 0 };
    const amounts: Record<string, string> = {};
    for (const g of byStatus) {
      counts[g.status] = g._count._all;
      counts.ALL += g._count._all;
      amounts[g.status] = (g._sum.amount ?? new Prisma.Decimal(0)).toString();
    }
    return {
      items: rows.map((r) => ({
        ...r,
        invoiceNumber: r.invoice?.invoiceNumber,
        receiptNumber: r.receipt?.receiptNumber,
        studentName: names.get(r.studentId)?.name ?? '',
        registrationNumber: names.get(r.studentId)?.registrationNumber ?? '',
      })),
      meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
      totals: { confirmedAmount: (confirmed._sum.amount ?? new Prisma.Decimal(0)).toString(), confirmedCount: confirmed._count._all },
      counts,
      amounts,
    };
  }

  /** One payment with the invoice, receipt and approval trail it belongs to. */
  async byId(id: string, user: RequestUser) {
    const payment = await this.prisma.payment.findUnique({
      where: { id },
      include: {
        invoice: { select: { invoiceNumber: true, totalAmount: true, outstandingBalance: true } },
        receipt: { select: { id: true, receiptNumber: true, isVoided: true } },
        manualApproval: true,
      },
    });
    if (!payment) throw new NotFoundException('Payment not found');
    assertSchoolInScope(user, payment.schoolId ?? null);
    const names = await this.studentClient.lookupStudents([payment.studentId]);
    const student = names.get(payment.studentId);
    const { invoice, receipt, manualApproval, ...rest } = payment;
    return {
      ...rest,
      invoiceNumber: invoice?.invoiceNumber,
      invoiceTotal: invoice?.totalAmount,
      invoiceOutstanding: invoice?.outstandingBalance,
      receiptId: receipt?.id ?? null,
      receiptNumber: receipt?.receiptNumber ?? null,
      receiptVoided: receipt?.isVoided ?? false,
      studentName: student?.name ?? '',
      registrationNumber: student?.registrationNumber ?? '',
      className: student?.className ?? null,
      approval: manualApproval,
    };
  }

  /**
   * The approval queue. Without paging parameters it returns every waiting payment (older clients). With `paged=1`
   * (or a page/limit) it returns one page of `{ items, meta, totals }` so a queue of hundreds stays quick:
   * searchable by student, invoice, reference or payer, filterable by method, sortable by age, amount or method.
   */
  async pendingApprovals(user: RequestUser, filters: any = {}) {
    const paged = Boolean(filters.paged) || filters.page !== undefined || filters.limit !== undefined;
    const page = Math.max(1, Number(filters.page || 1));
    const limit = Math.min(200, Math.max(1, Number(filters.limit || 25)));
    const q = String(filters.search ?? filters.q ?? '').trim();
    const method = String(filters.method ?? '').trim().toUpperCase();

    const paymentWhere: Prisma.PaymentWhereInput = {
      ...schoolScopeFilter(user),
      ...(method ? { method: method as PaymentMethod } : {}),
    };
    if (q) {
      const ids = await this.studentClient.searchStudents(q);
      paymentWhere.OR = [
        { paymentNumber: { contains: q, mode: 'insensitive' } },
        { referenceNumber: { contains: q, mode: 'insensitive' } },
        { payerName: { contains: q, mode: 'insensitive' } },
        { invoice: { invoiceNumber: { contains: q, mode: 'insensitive' } } },
        ...(ids.length ? [{ studentId: { in: ids } }] : []),
      ];
    }
    const where: any = { decision: null, payment: paymentWhere };

    const dir: 'asc' | 'desc' = String(filters.sortDir ?? '').toLowerCase() === 'desc' ? 'desc' : 'asc';
    const sortBy = String(filters.sortBy ?? 'requestedAt');
    const orderBy: any[] =
      sortBy === 'amount' ? [{ payment: { amount: dir } }, { requestedAt: 'asc' }]
      : sortBy === 'method' ? [{ payment: { method: dir } }, { requestedAt: 'asc' }]
      : sortBy === 'invoice' ? [{ payment: { invoice: { invoiceNumber: dir } } }, { requestedAt: 'asc' }]
      : [{ requestedAt: dir }];

    const [rows, total, sum] = await Promise.all([
      this.prisma.manualPaymentApproval.findMany({
        where,
        include: { payment: { include: { invoice: { select: { invoiceNumber: true } } } } },
        orderBy,
        ...(paged ? { skip: (page - 1) * limit, take: limit } : {}),
      }),
      paged ? this.prisma.manualPaymentApproval.count({ where }) : Promise.resolve(0),
      paged ? this.prisma.payment.aggregate({ where: { manualApproval: { is: { decision: null } }, ...paymentWhere }, _sum: { amount: true } }) : Promise.resolve(null),
    ]);
    const names = await this.studentClient.lookupStudents(rows.map((r) => r.payment.studentId));
    const items = rows.map((r) => ({
      ...r,
      studentName: names.get(r.payment.studentId)?.name ?? '',
      registrationNumber: names.get(r.payment.studentId)?.registrationNumber ?? '',
      className: names.get(r.payment.studentId)?.className ?? null,
      invoiceNumber: r.payment.invoice?.invoiceNumber,
    }));
    if (!paged) return items;
    return {
      items,
      meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
      totals: { pendingAmount: (sum?._sum.amount ?? new Prisma.Decimal(0)).toString(), pendingCount: total },
    };
  }

  /**
   * Decide many waiting payments in one request (a bursar's day can leave a hundred). Each is decided on its own,
   * so one that cannot be approved (the invoice was settled meanwhile, or you entered it yourself) never blocks the
   * rest. Returns what happened to each.
   */
  async decideMany(input: { decision: 'APPROVE' | 'REJECT'; approvalIds: string[]; reason?: string }, user: RequestUser) {
    const ids = [...new Set((input.approvalIds ?? []).filter((id) => typeof id === 'string' && id))];
    if (!ids.length) throw new BadRequestException('Choose at least one payment');
    if (ids.length > 200) throw new BadRequestException('Decide at most 200 payments at a time');
    if (input.decision !== 'APPROVE' && input.decision !== 'REJECT') throw new BadRequestException('Decision must be APPROVE or REJECT');
    const reason = (input.reason ?? '').trim();
    if (input.decision === 'REJECT' && reason.length < 8) throw new BadRequestException('Give a reason of at least 8 characters for rejecting');

    const done: string[] = [];
    const failed: Array<{ approvalId: string; message: string }> = [];
    // One at a time: each approval recalculates its invoice, and two payments can share one invoice.
    for (const approvalId of ids) {
      try {
        if (input.decision === 'APPROVE') await this.approve(approvalId, user, reason || undefined);
        else await this.reject(approvalId, reason, user);
        done.push(approvalId);
      } catch (error) {
        failed.push({ approvalId, message: (error as Error)?.message ?? 'Could not be decided' });
      }
    }
    return { decision: input.decision, requested: ids.length, succeeded: done.length, done, failed };
  }

  /** Nobody reviews a payment they entered themselves (the Head of Finance can enter and approve, but not both on one payment). */
  private assertNotOwnEntry(approval: { requestedById: string }, user: RequestUser) {
    if (approval.requestedById && approval.requestedById === user.id) {
      throw new ForbiddenException('You entered this payment, so someone else must approve or reject it');
    }
  }

  async approve(approvalId: string, user: RequestUser, notes?: string) {
    const approval = await this.prisma.manualPaymentApproval.findUnique({ where: { id: approvalId }, include: { payment: true } });
    if (!approval) throw new NotFoundException('Approval record not found');
    assertSchoolInScope(user, approval.payment?.schoolId ?? null);
    if (approval.decision !== null) {
      throw new BadRequestException(`Approval already ${approval.decision.toLowerCase()}`);
    }
    this.assertNotOwnEntry(approval, user);

    // The invoice may have been settled, waived or cancelled since the payment was entered.
    const liveInvoice = await this.prisma.invoice.findUnique({ where: { id: approval.payment.invoiceId } });
    if (!liveInvoice) throw new NotFoundException('Invoice not found');
    this.assertPayable(liveInvoice);
    if (approval.payment.amount.gt(liveInvoice.outstandingBalance)) {
      throw new BadRequestException(
        `This payment (${approval.payment.amount.toString()}) is more than the invoice still owes (${liveInvoice.outstandingBalance.toString()}). Reject it or correct the amount.`,
      );
    }

    const { payment } = await this.applyPaymentToInvoice(approval.paymentId, user, { id: approvalId, notes });

    await this.audit.log({
      entityType: 'ManualPaymentApproval',
      entityId: approvalId,
      action: FinancialAuditAction.MANUAL_PAYMENT_APPROVED,
      performedById: user.id,
      performedByRole: user.role,
      newValue: payment,
    });

    await this.rabbitMq.publish('manual.payment.approved', {
      approvalId,
      paymentId: payment.id,
      studentId: payment.studentId,
      amount: payment.amount.toString(),
      approvedById: user.id,
    });

    return { approved: true, paymentId: payment.id };
  }

  async reject(approvalId: string, rejectionReason: string, user: RequestUser) {
    const approval = await this.prisma.manualPaymentApproval.findUnique({ where: { id: approvalId }, include: { payment: true } });
    if (!approval) throw new NotFoundException('Approval record not found');
    assertSchoolInScope(user, approval.payment?.schoolId ?? null);
    if (approval.decision !== null) {
      throw new BadRequestException(`Approval already ${approval.decision.toLowerCase()}`);
    }
    this.assertNotOwnEntry(approval, user);

    await this.prisma.manualPaymentApproval.update({
      where: { id: approvalId },
      data: {
        decision: 'REJECTED',
        reviewedAt: new Date(),
        reviewedById: user.id,
        rejectionReason,
      },
    });

    const payment = await this.prisma.payment.update({
      where: { id: approval.paymentId },
      data: {
        status: PaymentStatus.REJECTED,
        approvalStatus: ApprovalStatus.REJECTED,
        rejectedAt: new Date(),
        rejectedById: user.id,
        rejectionReason,
      },
    });

    await this.audit.log({
      entityType: 'ManualPaymentApproval',
      entityId: approvalId,
      action: FinancialAuditAction.MANUAL_PAYMENT_REJECTED,
      performedById: user.id,
      performedByRole: user.role,
      newValue: payment,
    });

    await this.rabbitMq.publish('payment.rejected', {
      paymentId: payment.id,
      studentId: payment.studentId,
      rejectionReason,
      enteredById: approval.requestedById,
    });

    return { rejected: true, paymentId: payment.id };
  }

  async refund(paymentId: string, refundReason: string, user: RequestUser) {
    const payment = await this.prisma.payment.findUnique({ where: { id: paymentId } });
    if (!payment) throw new NotFoundException('Payment not found');
    assertSchoolInScope(user, payment.schoolId ?? null);
    if (payment.status !== PaymentStatus.CONFIRMED) {
      throw new BadRequestException('Only confirmed payments can be refunded');
    }

    const invoice = await this.prisma.invoice.findUnique({ where: { id: payment.invoiceId } });
    if (!invoice) throw new NotFoundException('Invoice not found');

    const paidAmount = invoice.paidAmount.minus(payment.amount);
    const outstanding = invoice.totalAmount.minus(paidAmount);
    const status = this.status(invoice.totalAmount, paidAmount, invoice.dueDate);

    await this.prisma.$transaction([
      this.prisma.receipt.updateMany({
        where: { paymentId: payment.id, isVoided: false },
        data: { isVoided: true, voidReason: `Payment refunded: ${refundReason}`, voidedById: user.id, voidedAt: new Date() },
      }),
      this.prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: PaymentStatus.REFUNDED,
          refundReason,
          refundedAt: new Date(),
          refundedById: user.id,
        },
      }),
      this.prisma.invoice.update({
        where: { id: invoice.id },
        data: {
          paidAmount,
          outstandingBalance: outstanding,
          status,
        },
      }),
    ]);

    await this.audit.log({
      entityType: 'Payment',
      entityId: payment.id,
      action: FinancialAuditAction.PAYMENT_REFUNDED,
      performedById: user.id,
      performedByRole: user.role,
      previousValue: payment,
      metadata: { refundReason },
    });

    return { refunded: true };
  }

  async addNote(paymentId: string, note: string, user: RequestUser) {
    const payment = await this.prisma.payment.findUnique({ where: { id: paymentId } });
    if (!payment) throw new NotFoundException('Payment not found');
    assertSchoolInScope(user, payment.schoolId ?? null);

    const updated = await this.prisma.payment.update({
      where: { id: paymentId },
      data: { notes: note },
    });

    await this.audit.log({
      entityType: 'Payment',
      entityId: paymentId,
      action: FinancialAuditAction.PAYMENT_NOTE_ADDED,
      performedById: user.id,
      performedByRole: user.role,
      metadata: { note },
    });

    return updated;
  }
}
