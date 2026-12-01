import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { createReadStream } from 'fs';
import { Response } from 'express';
import { ROLES } from '../common/constants/roles';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { RequestUser } from '../common/interfaces/request-user.interface';
import { ApplyDiscountDto } from './dto/apply-discount.dto';
import { CancelInvoiceDto } from './dto/cancel-invoice.dto';
import { GenerateInvoicesDto } from './dto/generate-invoices.dto';
import { WaiveInvoiceDto } from './dto/waive-invoice.dto';
import { ApplyFeeRecalculationDto } from './dto/apply-fee-recalculation.dto';
import { InvoicesService } from './invoices.service';
import { DeleteInvoicesDto } from './dto/delete-invoices.dto';
import { LineDiscountDto, LineWaiveDto } from './dto/line-adjustment.dto';

@ApiTags('Finance - Invoices')
@Controller('finance/invoices')
export class InvoicesController {
  constructor(private readonly invoicesService: InvoicesService) {}

  /** A sample invoice in this school's own look (logo, colours, payment info), for the branding and payment-info screens. */
  @Get('preview/pdf')
  @Roles(ROLES.FINANCE, ROLES.HEAD_OF_FINANCE, ROLES.MANAGER, ROLES.HEAD_OF_SCHOOL, ROLES.SUPER_ADMIN, ROLES.SYSTEM_ADMIN)
  async sample(@CurrentUser() user: RequestUser, @Res() res: Response) {
    const file = await this.invoicesService.samplePdf(user);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'inline; filename="sample-invoice.pdf"');
    createReadStream(file.fullPath).pipe(res);
  }

  @Post('generate')
  @Roles(ROLES.FINANCE, ROLES.HEAD_OF_FINANCE, ROLES.PRINCIPAL, ROLES.MANAGER, ROLES.HEAD_OF_SCHOOL, ROLES.SUPER_ADMIN, ROLES.SYSTEM_ADMIN)
  generate(@Body() dto: GenerateInvoicesDto, @CurrentUser() user?: RequestUser) {
    return this.invoicesService.generate(dto, user!);
  }

  @Get()
  @Roles(
    ROLES.FINANCE, ROLES.HEAD_OF_FINANCE,
    ROLES.PRINCIPAL, ROLES.MANAGER, ROLES.HEAD_OF_SCHOOL, ROLES.SUPER_ADMIN,
    ROLES.SYSTEM_ADMIN,
    ROLES.MANAGING_DIRECTOR,
    ROLES.BOARD_DIRECTOR,
    // Parents and students get only their own invoices; the service narrows the query.
    ROLES.PARENT,
    ROLES.STUDENT,
  )
  list(@Query() query: any, @CurrentUser() user?: RequestUser) {
    return this.invoicesService.list(query, user!);
  }

  /** Delete invoices for good: chosen ones, one student's, one class's, or all of them (optionally one term). */
  @Post('delete')
  @Roles(ROLES.FINANCE, ROLES.HEAD_OF_FINANCE, ROLES.MANAGER, ROLES.HEAD_OF_SCHOOL, ROLES.SUPER_ADMIN, ROLES.SYSTEM_ADMIN)
  deleteMany(@Body() dto: DeleteInvoicesDto, @CurrentUser() user: RequestUser) {
    return this.invoicesService.deleteInvoices(dto, user);
  }

  @Get('jobs/:jobId')
  @Roles(ROLES.FINANCE, ROLES.HEAD_OF_FINANCE, ROLES.PRINCIPAL, ROLES.MANAGER, ROLES.HEAD_OF_SCHOOL, ROLES.SUPER_ADMIN, ROLES.SYSTEM_ADMIN)
  jobStatus(@Param('jobId') jobId: string) {
    return this.invoicesService.getJob(jobId);
  }

  @Get(':id/fee-recalculation/preview')
  @Roles(ROLES.FINANCE, ROLES.HEAD_OF_FINANCE, ROLES.PRINCIPAL, ROLES.MANAGER, ROLES.HEAD_OF_SCHOOL, ROLES.SUPER_ADMIN, ROLES.SYSTEM_ADMIN)
  feeRecalculationPreview(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.invoicesService.previewFeeRecalculation(id, user);
  }

  @Post(':id/fee-recalculation/apply')
  @Roles(ROLES.FINANCE, ROLES.HEAD_OF_FINANCE, ROLES.PRINCIPAL, ROLES.MANAGER, ROLES.HEAD_OF_SCHOOL, ROLES.SUPER_ADMIN, ROLES.SYSTEM_ADMIN)
  applyFeeRecalculation(@Param('id') id: string, @Body() dto: ApplyFeeRecalculationDto, @CurrentUser() user: RequestUser) {
    return this.invoicesService.applyFeeRecalculation(id, dto, user);
  }

  @Get(':id')
  @Roles(
    ROLES.FINANCE, ROLES.HEAD_OF_FINANCE,
    ROLES.PRINCIPAL, ROLES.MANAGER, ROLES.HEAD_OF_SCHOOL, ROLES.SUPER_ADMIN,
    ROLES.SYSTEM_ADMIN,
    ROLES.PARENT,
    ROLES.STUDENT,
  )
  byId(@Param('id') id: string, @CurrentUser() user?: RequestUser) {
    return this.invoicesService.byId(id, user!);
  }

  @Get('student/:studentId')
  @Roles(
    ROLES.FINANCE, ROLES.HEAD_OF_FINANCE,
    ROLES.PRINCIPAL, ROLES.MANAGER, ROLES.HEAD_OF_SCHOOL, ROLES.SUPER_ADMIN,
    ROLES.SYSTEM_ADMIN,
    ROLES.PARENT,
    ROLES.STUDENT,
  )
  byStudent(@Param('studentId') studentId: string, @CurrentUser() user?: RequestUser) {
    return this.invoicesService.byStudent(studentId, user!);
  }

  @Patch(':id/discount')
  @Roles(ROLES.FINANCE, ROLES.HEAD_OF_FINANCE, ROLES.PRINCIPAL, ROLES.MANAGER, ROLES.HEAD_OF_SCHOOL, ROLES.SUPER_ADMIN, ROLES.SYSTEM_ADMIN)
  discount(@Param('id') id: string, @Body() dto: ApplyDiscountDto, @CurrentUser() user?: RequestUser) {
    return this.invoicesService.applyDiscount(id, dto.discountAmount, dto.discountReason, user!);
  }

  @Patch(':id/lines/:lineId/discount')
  @Roles(ROLES.FINANCE, ROLES.HEAD_OF_FINANCE, ROLES.PRINCIPAL, ROLES.MANAGER, ROLES.HEAD_OF_SCHOOL, ROLES.SUPER_ADMIN, ROLES.SYSTEM_ADMIN)
  discountLine(@Param('id') id: string, @Param('lineId') lineId: string, @Body() dto: LineDiscountDto, @CurrentUser() user: RequestUser) {
    return this.invoicesService.discountLine(id, lineId, dto.discountAmount, dto.discountReason, user);
  }

  @Patch(':id/lines/:lineId/waive')
  @Roles(ROLES.FINANCE, ROLES.HEAD_OF_FINANCE, ROLES.PRINCIPAL, ROLES.MANAGER, ROLES.HEAD_OF_SCHOOL, ROLES.SUPER_ADMIN, ROLES.SYSTEM_ADMIN)
  waiveLine(@Param('id') id: string, @Param('lineId') lineId: string, @Body() dto: LineWaiveDto, @CurrentUser() user: RequestUser) {
    return this.invoicesService.waiveLine(id, lineId, dto.waiverReason, !!dto.restore, user);
  }

  @Patch(':id/cancel')
  @Roles(ROLES.FINANCE, ROLES.HEAD_OF_FINANCE, ROLES.PRINCIPAL, ROLES.MANAGER, ROLES.HEAD_OF_SCHOOL, ROLES.SUPER_ADMIN, ROLES.SYSTEM_ADMIN)
  cancel(@Param('id') id: string, @Body() dto: CancelInvoiceDto, @CurrentUser() user?: RequestUser) {
    return this.invoicesService.cancel(id, dto.cancellationReason, user!);
  }

  @Patch(':id/waive')
  @Roles(ROLES.FINANCE, ROLES.HEAD_OF_FINANCE, ROLES.PRINCIPAL, ROLES.MANAGER, ROLES.HEAD_OF_SCHOOL, ROLES.SUPER_ADMIN, ROLES.SYSTEM_ADMIN)
  waive(@Param('id') id: string, @Body() dto: WaiveInvoiceDto, @CurrentUser() user?: RequestUser) {
    return this.invoicesService.waive(id, dto.waiverReason, user!);
  }

  @Get(':id/pdf')
  @Roles(ROLES.FINANCE, ROLES.HEAD_OF_FINANCE, ROLES.PRINCIPAL, ROLES.MANAGER, ROLES.HEAD_OF_SCHOOL, ROLES.SUPER_ADMIN, ROLES.SYSTEM_ADMIN, ROLES.PARENT, ROLES.STUDENT)
  async pdf(@Param('id') id: string, @CurrentUser() user: RequestUser, @Res() res: Response) {
    const file = await this.invoicesService.getPdfFile(id, user);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${file.fileName}"`);
    createReadStream(file.fullPath).pipe(res);
  }

  @Post(':id/send')
  @Roles(ROLES.FINANCE, ROLES.HEAD_OF_FINANCE, ROLES.MANAGER, ROLES.HEAD_OF_SCHOOL, ROLES.SUPER_ADMIN, ROLES.SYSTEM_ADMIN)
  send(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.invoicesService.notifyParent(id, user);
  }

  @Post(':id/regenerate-pdf')
  @Roles(ROLES.FINANCE, ROLES.HEAD_OF_FINANCE, ROLES.PRINCIPAL, ROLES.MANAGER, ROLES.HEAD_OF_SCHOOL, ROLES.SUPER_ADMIN, ROLES.SYSTEM_ADMIN)
  regenerate(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.invoicesService.regeneratePdf(id, user);
  }

  @Delete(':id')
  @Roles(ROLES.FINANCE, ROLES.HEAD_OF_FINANCE, ROLES.MANAGER, ROLES.HEAD_OF_SCHOOL, ROLES.SUPER_ADMIN, ROLES.SYSTEM_ADMIN)
  remove(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.invoicesService.deleteInvoices({ scope: 'SELECTED', invoiceIds: [id] }, user);
  }
}
