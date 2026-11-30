import { Body, Controller, Delete, Get, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequestUser } from '../common/interfaces/request-user.interface';
import { ROLES } from '../common/constants/roles';
import { BankAccountsService } from './bank-accounts.service';
import { AddStatementLinesDto, CreateBankAccountDto, CreateReconciliationDto, MatchStatementLineDto } from './bank-accounts.dto';
const READ = [ROLES.FINANCE, ROLES.HEAD_OF_FINANCE, ROLES.MANAGER, ROLES.SUPER_ADMIN, ROLES.SYSTEM_ADMIN];
@ApiTags('Finance - Bank Accounting')
@Controller('finance/bank-accounting')
export class BankAccountsController {
  constructor(private readonly service: BankAccountsService) {}
  @Get('accounts') @Roles(...READ) accounts(@CurrentUser() u: RequestUser) { return this.service.accounts(u); }
  @Post('accounts') @Roles(...READ) createAccount(@Body() d: CreateBankAccountDto, @CurrentUser() u: RequestUser) { return this.service.createAccount(d, u); }
  @Get('accounts/:id/ledger') @Roles(...READ) ledger(@Param('id') id: string, @Query('page') page: string, @Query('limit') limit: string, @CurrentUser() u: RequestUser) { return this.service.ledger(u, id, Number(page) || 1, Number(limit) || 10); }
  @Get('reconciliations') @Roles(...READ) reconciliations(@Query('bankAccountId') id: string, @CurrentUser() u: RequestUser) { return this.service.reconciliations(u, id); }
  @Post('reconciliations') @Roles(...READ) createReconciliation(@Body() d: CreateReconciliationDto, @CurrentUser() u: RequestUser) { return this.service.createReconciliation(d, u); }
  @Get('reconciliations/:id') @Roles(...READ) reconciliation(@Param('id') id: string, @CurrentUser() u: RequestUser) { return this.service.reconciliation(id, u); }
  @Post('reconciliations/:id/statement-lines') @Roles(...READ) addStatementLines(@Param('id') id: string, @Body() d: AddStatementLinesDto, @CurrentUser() u: RequestUser) { return this.service.addStatementLines(id, d, u); }
  @Post('reconciliations/:id/statement-lines/:lineId/match') @Roles(...READ) matchLine(@Param('id') id: string, @Param('lineId') lineId: string, @Body() d: MatchStatementLineDto, @CurrentUser() u: RequestUser) { return this.service.matchLine(id, lineId, d.ledgerEntryId, u); }
  @Post('reconciliations/:id/statement-lines/:lineId/unmatch') @Roles(...READ) unmatchLine(@Param('id') id: string, @Param('lineId') lineId: string, @CurrentUser() u: RequestUser) { return this.service.unmatchLine(id, lineId, u); }
  @Post('reconciliations/:id/auto-match') @Roles(...READ) autoMatch(@Param('id') id: string, @CurrentUser() u: RequestUser) { return this.service.autoMatch(id, u); }
  @Post('reconciliations/:id/complete') @Roles(...READ) complete(@Param('id') id: string, @CurrentUser() u: RequestUser) { return this.service.completeReconciliation(id, u); }
  @Delete('reconciliations/:id') @Roles(...READ) delete(@Param('id') id: string, @CurrentUser() u: RequestUser) { return this.service.deleteReconciliation(id, u); }
}
