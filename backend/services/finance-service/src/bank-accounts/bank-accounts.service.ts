import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { RequestUser } from '../common/interfaces/request-user.interface';
import { AddStatementLinesDto, CreateBankAccountDto, CreateReconciliationDto } from './bank-accounts.dto';

@Injectable()
export class BankAccountsService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}
  private school(user: RequestUser): string {
    const id = user.activeSchoolId || (user.scope === 'SCHOOL' && user.schoolIds?.length === 1 ? user.schoolIds[0] : undefined);
    if (!id) throw new BadRequestException('Select a school before managing bank accounting');
    if (user.scope === 'SCHOOL' && !user.schoolIds?.includes(id)) throw new NotFoundException('School is outside your scope');
    return id;
  }
  private number(value: unknown): number { return Number(value ?? 0); }
  private q<T = any>(sql: string, ...values: unknown[]): Promise<T[]> { return this.prisma.$queryRawUnsafe(sql, ...values) as Promise<T[]>; }
  private x(sql: string, ...values: unknown[]): Promise<number> { return this.prisma.$executeRawUnsafe(sql, ...values); }
  private async log(bankAction: string, entityType: string, row: any, user: RequestUser, previousValue?: any) {
    // PAYMENT_RECORDED is supported by the currently deployed generated client;
    // metadata carries the precise bank action until all services regenerate.
    await this.audit.log({ entityType, entityId: row.id, action: 'PAYMENT_RECORDED' as any, performedById: user.id, performedByRole: user.role, previousValue, newValue: row, metadata: { schoolId: row.schoolId, bankAction } });
  }
  private async account(id: string, schoolId: string) {
    const rows = await this.q('SELECT b.* FROM finance."BankAccount" b WHERE b.id=$1 AND b."schoolId"=$2', id, schoolId);
    return rows[0] ?? null;
  }

  accounts(user: RequestUser) {
    return this.q('SELECT b.*, (b."openingBalance" + COALESCE(SUM(l.amount),0)) AS "currentBalance", COUNT(l.id)::int AS "ledgerEntryCount" FROM finance."BankAccount" b LEFT JOIN finance."BankLedgerEntry" l ON l."bankAccountId"=b.id WHERE b."schoolId"=$1 GROUP BY b.id ORDER BY b.code', this.school(user));
  }
  async createAccount(dto: CreateBankAccountDto, user: RequestUser) {
    const schoolId = this.school(user); const code = dto.code.trim().toUpperCase();
    if ((await this.q('SELECT id FROM finance."BankAccount" WHERE "schoolId"=$1 AND code=$2', schoolId, code))[0]) throw new ConflictException(`Bank account ${code} already exists`);
    const row = (await this.q('INSERT INTO finance."BankAccount" (id,"schoolId",code,name,"bankName","accountNumber",currency,"openingBalance",status,"createdById","createdAt","updatedAt") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,\'ACTIVE\',$9,NOW(),NOW()) RETURNING *', randomUUID(), schoolId, code, dto.name, dto.bankName, dto.accountNumber, dto.currency || 'TZS', dto.openingBalance ?? 0, user.id))[0];
    await this.log('BANK_ACCOUNT_CREATED', 'BankAccount', row, user); return { ...row, currentBalance: row.openingBalance };
  }
  async ledger(user: RequestUser, bankAccountId: string, page = 1, limit = 10) {
    const schoolId = this.school(user); const account = await this.account(bankAccountId, schoolId); if (!account) throw new NotFoundException('Bank account not found');
    limit = Math.min(Math.max(limit, 1), 100); page = Math.max(page, 1); const offset = (page - 1) * limit;
    const [entries, summary] = await Promise.all([this.q('SELECT * FROM finance."BankLedgerEntry" WHERE "schoolId"=$1 AND "bankAccountId"=$2 ORDER BY "transactionDate" DESC,"createdAt" DESC LIMIT $3 OFFSET $4', schoolId, bankAccountId, limit, offset), this.q('SELECT COUNT(*)::int AS total, COALESCE(SUM(amount),0) AS movement FROM finance."BankLedgerEntry" WHERE "schoolId"=$1 AND "bankAccountId"=$2', schoolId, bankAccountId)]);
    const total = Number((summary[0] as any)?.total ?? 0); return { account, openingBalance: account.openingBalance, currentBalance: this.number(account.openingBalance) + this.number((summary[0] as any)?.movement), entries, pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) } };
  }

  reconciliations(user: RequestUser, bankAccountId?: string) { const schoolId = this.school(user); return bankAccountId ? this.q('SELECT r.*,b.code AS "bankAccountCode",b.name AS "bankAccountName",(SELECT COUNT(*)::int FROM finance."BankStatementLine" s WHERE s."reconciliationId"=r.id) AS "statementLineCount" FROM finance."BankReconciliation" r JOIN finance."BankAccount" b ON b.id=r."bankAccountId" WHERE r."schoolId"=$1 AND r."bankAccountId"=$2 ORDER BY r."statementDate" DESC', schoolId, bankAccountId) : this.q('SELECT r.*,b.code AS "bankAccountCode",b.name AS "bankAccountName",(SELECT COUNT(*)::int FROM finance."BankStatementLine" s WHERE s."reconciliationId"=r.id) AS "statementLineCount" FROM finance."BankReconciliation" r JOIN finance."BankAccount" b ON b.id=r."bankAccountId" WHERE r."schoolId"=$1 ORDER BY r."statementDate" DESC', schoolId); }
  async reconciliation(id: string, user: RequestUser) {
    const schoolId = this.school(user); const row = (await this.q('SELECT r.*,b.code AS "bankAccountCode",b.name AS "bankAccountName" FROM finance."BankReconciliation" r JOIN finance."BankAccount" b ON b.id=r."bankAccountId" WHERE r.id=$1 AND r."schoolId"=$2', id, schoolId))[0]; if (!row) throw new NotFoundException('Bank reconciliation not found');
    const statementLines = await this.q('SELECT s.*,l.description AS "matchedLedgerDescription",l."referenceNumber" AS "matchedLedgerReference" FROM finance."BankStatementLine" s LEFT JOIN finance."BankLedgerEntry" l ON l.id=s."matchedLedgerEntryId" WHERE s."reconciliationId"=$1 ORDER BY s."transactionDate",s."createdAt"', id);
    const previous = (await this.q('SELECT MAX("statementDate") AS "statementDate" FROM finance."BankReconciliation" WHERE "schoolId"=$1 AND "bankAccountId"=$2 AND status=\'COMPLETED\' AND "statementDate" < $3', schoolId, row.bankAccountId, row.statementDate))[0] as any;
    const previousStatementDate = previous?.statementDate ?? null;
    const candidates = previousStatementDate
      ? await this.q('SELECT * FROM finance."BankLedgerEntry" WHERE "schoolId"=$1 AND "bankAccountId"=$2 AND "isReconciled"=false AND "transactionDate" >= ($3::timestamp + interval \'1 day\') AND "transactionDate" < ($4::timestamp + interval \'1 day\') ORDER BY "transactionDate","createdAt"', schoolId, row.bankAccountId, previousStatementDate, row.statementDate)
      : await this.q('SELECT * FROM finance."BankLedgerEntry" WHERE "schoolId"=$1 AND "bankAccountId"=$2 AND "isReconciled"=false AND "transactionDate" < ($3::timestamp + interval \'1 day\') ORDER BY "transactionDate","createdAt"', schoolId, row.bankAccountId, row.statementDate);
    return { ...row, previousStatementDate, periodStart: previousStatementDate ? new Date(new Date(previousStatementDate).getTime() + 86_400_000) : null, statementLines, candidates };
  }
  async createReconciliation(dto: CreateReconciliationDto, user: RequestUser) {
    const schoolId = this.school(user); const account = await this.account(dto.bankAccountId, schoolId); if (!account || account.status !== 'ACTIVE') throw new NotFoundException('Active bank account not found');
    if ((await this.q('SELECT id FROM finance."BankReconciliation" WHERE "schoolId"=$1 AND "bankAccountId"=$2 AND status=\'OPEN\'', schoolId, dto.bankAccountId))[0]) throw new ConflictException('Complete the open reconciliation for this bank account first');
    const last = (await this.q('SELECT MAX("statementDate") AS "statementDate" FROM finance."BankReconciliation" WHERE "schoolId"=$1 AND "bankAccountId"=$2 AND status=\'COMPLETED\'', schoolId, dto.bankAccountId))[0] as any;
    if (last?.statementDate && new Date(dto.statementDate) <= new Date(last.statementDate)) throw new BadRequestException('Statement ending date must be after the last completed reconciliation');
    const sum = (await this.q('SELECT COALESCE(SUM(amount),0) AS movement FROM finance."BankLedgerEntry" WHERE "schoolId"=$1 AND "bankAccountId"=$2 AND "transactionDate" < ($3::timestamp + interval \'1 day\')', schoolId, dto.bankAccountId, new Date(dto.statementDate)))[0]; const book = this.number(account.openingBalance) + this.number(sum.movement);
    const row = (await this.q('INSERT INTO finance."BankReconciliation" (id,"schoolId","bankAccountId","statementDate","statementEndingBalance","bookBalance",difference,status,notes,"createdById","createdAt") VALUES ($1,$2,$3,$4,$5,$6,$7,\'OPEN\',$8,$9,NOW()) RETURNING *', randomUUID(), schoolId, dto.bankAccountId, new Date(dto.statementDate), dto.statementEndingBalance, book, this.number(dto.statementEndingBalance)-book, dto.notes ?? null, user.id))[0]; await this.log('BANK_RECONCILIATION_CREATED', 'BankReconciliation', row, user); return row;
  }
  async addStatementLines(id: string, dto: AddStatementLinesDto, user: RequestUser) { const r = await this.reconciliation(id,user); if (r.status !== 'OPEN') throw new BadRequestException('Completed reconciliations cannot be changed'); if (!dto.lines.length) throw new BadRequestException('Add at least one statement line'); if(dto.lines.length>2000)throw new BadRequestException('A statement import cannot exceed 2,000 rows'); const start=r.periodStart?new Date(r.periodStart):null;const end=new Date(r.statementDate);end.setUTCDate(end.getUTCDate()+1);for(const line of dto.lines){const transactionDate=new Date(line.transactionDate);if(Number.isNaN(transactionDate.getTime()))throw new BadRequestException(`Invalid statement date: ${line.transactionDate}`);if((start&&transactionDate<start)||transactionDate>=end)throw new BadRequestException(`Statement line ${line.transactionDate} falls outside this reconciliation period`);if(!line.description.trim())throw new BadRequestException('Every statement line requires a narration');if(!Number.isFinite(Number(line.amount))||Number(line.amount)===0)throw new BadRequestException('Every statement line requires a non-zero amount');} await this.prisma.$transaction(async tx=>{for (const line of dto.lines) await tx.$executeRawUnsafe('INSERT INTO finance."BankStatementLine" (id,"reconciliationId","transactionDate",description,"referenceNumber",amount,status,"createdAt") VALUES ($1,$2,$3,$4,$5,$6,\'UNMATCHED\',NOW())', randomUUID(), id, new Date(line.transactionDate), line.description.trim(), line.referenceNumber?.trim() || null, line.amount);});return this.reconciliation(id,user); }
  async matchLine(reconciliationId: string,lineId:string,ledgerEntryId:string,user:RequestUser) { const r=await this.reconciliation(reconciliationId,user); if(r.status!=='OPEN') throw new BadRequestException('Completed reconciliations cannot be changed'); const line=r.statementLines.find((v:any)=>v.id===lineId); const ledger=r.candidates.find((v:any)=>v.id===ledgerEntryId); if(!line) throw new NotFoundException('Statement line not found'); if(!ledger) throw new NotFoundException('Unreconciled bank ledger entry not found'); if(Math.abs(this.number(line.amount)-this.number(ledger.amount))>0.01) throw new BadRequestException('Statement and ledger amounts must match'); await this.prisma.$transaction(async tx=>{await tx.$executeRawUnsafe('UPDATE finance."BankStatementLine" SET status=\'MATCHED\',"matchedLedgerEntryId"=$1 WHERE id=$2',ledgerEntryId,lineId);await tx.$executeRawUnsafe('UPDATE finance."BankLedgerEntry" SET "reconciliationId"=$1,"isReconciled"=true WHERE id=$2',reconciliationId,ledgerEntryId);});return this.reconciliation(reconciliationId,user); }
  async unmatchLine(reconciliationId:string,lineId:string,user:RequestUser) { const r=await this.reconciliation(reconciliationId,user); if(r.status!=='OPEN') throw new BadRequestException('Completed reconciliations cannot be changed'); const line=r.statementLines.find((v:any)=>v.id===lineId); if(!line) throw new NotFoundException('Statement line not found'); if(!line.matchedLedgerEntryId)return r; await this.prisma.$transaction(async tx=>{await tx.$executeRawUnsafe('UPDATE finance."BankStatementLine" SET status=\'UNMATCHED\',"matchedLedgerEntryId"=NULL WHERE id=$1',lineId);await tx.$executeRawUnsafe('UPDATE finance."BankLedgerEntry" SET "reconciliationId"=NULL,"isReconciled"=false WHERE id=$1',line.matchedLedgerEntryId);});return this.reconciliation(reconciliationId,user); }
  async autoMatch(reconciliationId:string,user:RequestUser) { const r=await this.reconciliation(reconciliationId,user); if(r.status!=='OPEN') throw new BadRequestException('Completed reconciliations cannot be changed'); const available=[...r.candidates]; const pairs:Array<{lineId:string;ledgerId:string}>=[]; for(const line of r.statementLines.filter((v:any)=>v.status==='UNMATCHED')) { const sameAmount=available.filter((v:any)=>Math.abs(this.number(v.amount)-this.number(line.amount))<=0.01); const ref=String(line.referenceNumber??'').trim().toLowerCase(); const refMatches=ref?sameAmount.filter((v:any)=>String(v.referenceNumber??'').trim().toLowerCase()===ref):[]; const chosen=refMatches.length===1?refMatches[0]:sameAmount.length===1?sameAmount[0]:undefined; if(chosen){pairs.push({lineId:line.id,ledgerId:chosen.id});available.splice(available.findIndex((v:any)=>v.id===chosen.id),1);} } if(!pairs.length)return {...r,autoMatch:{matched:0,skipped:r.statementLines.filter((v:any)=>v.status==='UNMATCHED').length}}; await this.prisma.$transaction(async tx=>{for(const pair of pairs){await tx.$executeRawUnsafe('UPDATE finance."BankStatementLine" SET status=\'MATCHED\',"matchedLedgerEntryId"=$1 WHERE id=$2 AND status=\'UNMATCHED\'',pair.ledgerId,pair.lineId);await tx.$executeRawUnsafe('UPDATE finance."BankLedgerEntry" SET "reconciliationId"=$1,"isReconciled"=true WHERE id=$2 AND "isReconciled"=false',reconciliationId,pair.ledgerId);}});const result=await this.reconciliation(reconciliationId,user);return {...result,autoMatch:{matched:pairs.length,skipped:result.statementLines.filter((v:any)=>v.status==='UNMATCHED').length}}; }
  async completeReconciliation(id:string,user:RequestUser) { const before=await this.reconciliation(id,user);if(before.status==='COMPLETED')return before;if(!before.statementLines.length)throw new BadRequestException('Add bank statement lines before completing reconciliation');const unmatched=before.statementLines.filter((v:any)=>v.status!=='MATCHED');if(unmatched.length)throw new BadRequestException(`${unmatched.length} statement line(s) are still unmatched`);if(Math.abs(this.number(before.difference))>0.01)throw new BadRequestException(`Reconciliation difference must be zero; current difference is ${before.difference}`);await this.x('UPDATE finance."BankReconciliation" SET status=\'COMPLETED\',"completedAt"=NOW(),"completedById"=$1 WHERE id=$2',user.id,id);const row={...before,status:'COMPLETED',completedById:user.id};await this.log('BANK_RECONCILIATION_COMPLETED','BankReconciliation',row,user,before);return row; }
  async deleteReconciliation(id: string, user: RequestUser) {
    const before = await this.reconciliation(id, user);
    if (before.status !== 'OPEN') throw new BadRequestException('Completed reconciliations cannot be deleted');
    await this.prisma.$transaction(async tx => {
      await tx.$executeRawUnsafe('UPDATE finance."BankLedgerEntry" SET "reconciliationId"=NULL,"isReconciled"=false WHERE "reconciliationId"=$1', id);
      await tx.$executeRawUnsafe('DELETE FROM finance."BankReconciliation" WHERE id=$1 AND "schoolId"=$2 AND status=\'OPEN\'', id, this.school(user));
    });
    await this.log('BANK_RECONCILIATION_DELETED', 'BankReconciliation', { ...before, status: 'DELETED' }, user, before);
    return { id, deleted: true };
  }
}
