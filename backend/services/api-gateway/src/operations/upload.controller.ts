import {
  BadRequestException,
  Controller,
  Body,
  Delete,
  ForbiddenException,
  Get,
  Logger,
  NotFoundException,
  OnModuleInit,
  Param,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { createReadStream, existsSync } from 'fs';
import { mkdir, unlink } from 'fs/promises';
import { diskStorage } from 'multer';
import * as path from 'path';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { GatewayUser, UiApiService } from '../ui/ui-api.service';
import { OperationRecord, OperationsStoreService } from './operations-store.service';

const UPLOAD_DIR = process.env.UPLOAD_DIR || '/opt/kilimanjaro/storage/uploads';
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_MIME = new Set([
  'image/jpeg', 'image/png', 'image/webp',
  'application/pdf', 'text/csv',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  // WPS Office uses vendor MIME values for otherwise standard Excel files.
  'application/wps-office.xls',
  'application/wps-office.xlsx',
]);

const storageOptions = diskStorage({
  destination: UPLOAD_DIR,
  filename: (_req: unknown, file: Express.Multer.File, cb: (e: Error | null, fn: string) => void) => {
    const ext = path.extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '');
    cb(null, `${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`);
  },
});

const fileFilter = (_req: unknown, file: Express.Multer.File, cb: (e: Error | null, ok: boolean) => void) => {
  ALLOWED_MIME.has(file.mimetype)
    ? cb(null, true)
    : cb(new BadRequestException(`File type not allowed: ${file.mimetype}. Upload a PDF, spreadsheet, CSV, or image.`), false);
};

@ApiTags('Files')
@ApiBearerAuth()
@Controller(['files', 'api/v1/files'])
export class UploadController implements OnModuleInit {
  private readonly logger = new Logger(UploadController.name);

  constructor(
    private readonly store: OperationsStoreService,
    private readonly ui: UiApiService,
  ) {}

  async onModuleInit() {
    await mkdir(UPLOAD_DIR, { recursive: true });
    this.logger.log(`Upload directory ready: ${UPLOAD_DIR}`);
  }

  /** Upload a file via multipart/form-data — returns {file: {id, url, ...}} */
  @Post('upload')
  @ApiOperation({ summary: 'Upload file (multipart/form-data, field name: file)' })
  @ApiConsumes('multipart/form-data')
  @Roles('SYSTEM_ADMIN', 'PRINCIPAL', 'FINANCE', 'HEAD_OF_FINANCE', 'HEAD_OF_DEPARTMENT', 'TEACHER', 'ACADEMIC_QA', 'MANAGING_DIRECTOR')
  @UseInterceptors(FileInterceptor('file', { storage: storageOptions, limits: { fileSize: MAX_FILE_SIZE_BYTES }, fileFilter }))
  uploadFile(@UploadedFile() file: Express.Multer.File, @CurrentUser() user: GatewayUser) {
    if (!file) throw new NotFoundException('No file received — use field name "file"');
    const record = this.store.create('files', {
      schoolId: user.activeSchoolId,
      originalName: file.originalname,
      mimeType: file.mimetype,
      sizeBytes: file.size,
      storageKey: `disk://${file.filename}`,
      uploadedById: user.id,
      uploadedByRole: user.role,
      visibility: 'PRIVATE',
      entityType: 'upload',
      folder: 'general',
    }, user) as OperationRecord;
    this.store.appendAudit({ action: 'FILE_UPLOADED', entityType: 'FileObject', entityId: record.id, afterJson: { name: file.originalname, size: file.size, mime: file.mimetype } }, user);
    return this.ui.envelope({ file: { ...record, url: `/api/v1/files/${record.id}/serve` } });
  }

  /** Manager/administration archive upload. The metadata is persisted with the
   * path so a future Secretary workspace can use the same secure records. */
  @Post('archive/upload')
  @ApiOperation({ summary: 'Upload a school e-file into the private archive' })
  @ApiConsumes('multipart/form-data')
  @Roles('SYSTEM_ADMIN', 'MANAGER')
  @UseInterceptors(FileInterceptor('file', { storage: storageOptions, limits: { fileSize: MAX_FILE_SIZE_BYTES }, fileFilter }))
  uploadEFile(
    @UploadedFile() file: Express.Multer.File,
    @Body() body: Record<string, string>,
    @CurrentUser() user: GatewayUser,
  ) {
    if (!file) throw new NotFoundException('No file received — use field name "file"');
    const record = this.store.create('files', {
      schoolId: user.activeSchoolId,
      originalName: file.originalname,
      title: body.title?.trim() || file.originalname,
      description: body.description?.trim() || '',
      category: body.category?.trim() || 'GENERAL',
      folder: body.folder?.trim() || 'school-records',
      mimeType: file.mimetype,
      sizeBytes: file.size,
      storageKey: `disk://${file.filename}`,
      uploadedById: user.id,
      uploadedByRole: user.role,
      visibility: 'PRIVATE',
      entityType: 'efile',
    }, user) as OperationRecord;
    this.store.appendAudit({ action: 'EFILE_UPLOADED', entityType: 'EFile', entityId: record.id, afterJson: { name: file.originalname, category: record.category, folder: record.folder } }, user);
    return this.ui.envelope({ file: { ...record, url: `/api/v1/files/${record.id}/serve` } });
  }

  @Get('archive/list')
  @Roles('SYSTEM_ADMIN', 'MANAGER')
  listEFiles(@CurrentUser() user: GatewayUser, @Query('category') category?: string) {
    const files = this.store.list<OperationRecord & { entityType?: string; schoolId?: string; category?: string; uploadedByRole?: string; folder?: string }>('files')
      .filter((file) => this.isEFileRecord(file))
      .filter((file) => !category || file.category === category)
      .filter((file) => user.scope === 'GROUP' || !file.schoolId || user.schoolIds?.includes(file.schoolId));
    return this.ui.envelope({ files: files.map((file) => ({
      ...file,
      title: file.title || file.originalName || 'Archived file',
      category: file.category || 'SCHOOL_RECORD',
      folder: file.folder === 'general' ? 'school-records' : (file.folder || 'school-records'),
      url: `/api/v1/files/${file.id}/serve`,
    })) });
  }

  /** Delete an archived E-File from both persistent metadata and disk. */
  @Delete('archive/:id')
  @Roles('SYSTEM_ADMIN', 'MANAGER')
  async deleteEFile(@Param('id') id: string, @CurrentUser() user: GatewayUser) {
    const record = this.store.get<OperationRecord>('files', id);
    if (!record || !this.isEFileRecord(record)) throw new NotFoundException('Archived file not found');
    return this.deleteStoredFile(record, user, 'EFILE_DELETED');
  }

  /** Serve a stored file — streams the actual bytes */
  @Get(':id/serve')
  @Roles('SYSTEM_ADMIN', 'PRINCIPAL', 'FINANCE', 'HEAD_OF_FINANCE', 'HEAD_OF_DEPARTMENT', 'TEACHER', 'ACADEMIC_QA', 'PARENT', 'STUDENT')
  async serveFile(@Param('id') id: string, @Res() res: Response, @CurrentUser() user: GatewayUser) {
    const record = this.store.get<OperationRecord>('files', id);
    if (!record) throw new NotFoundException('File not found');
    if (this.isEFileRecord(record) && !['SYSTEM_ADMIN', 'MANAGER'].includes(user.role)) {
      throw new ForbiddenException('The E-File Archive is restricted to managers');
    }
    this.assertSchoolAccess(record, user);
    const storageKey = String(record.storageKey ?? '');
    if (!storageKey.startsWith('disk://')) return res.status(404).json({ success: false, message: 'File not available for streaming' });
    const filename = storageKey.slice(7);
    const filePath = path.join(UPLOAD_DIR, filename);
    if (!existsSync(filePath)) throw new NotFoundException('File missing from storage');
    this.store.appendAudit({ action: 'FILE_SERVED', entityType: 'FileObject', entityId: id }, user);
    res.setHeader('Content-Type', String(record.mimeType ?? 'application/octet-stream'));
    res.setHeader('Content-Disposition', `inline; filename="${String(record.originalName ?? filename)}"`);
    createReadStream(filePath).pipe(res);
  }

  /** Delete a file and remove from disk */
  @Delete(':id')
  @Roles('SYSTEM_ADMIN', 'PRINCIPAL', 'FINANCE', 'HEAD_OF_FINANCE')
  async deleteFile(@Param('id') id: string, @CurrentUser() user: GatewayUser) {
    const record = this.store.get<OperationRecord>('files', id);
    if (!record) throw new NotFoundException('File not found');
    if (user.role === 'MANAGER' && !this.isEFileRecord(record)) {
      throw new ForbiddenException('Managers may only delete files from the E-File Archive');
    }
    return this.deleteStoredFile(record, user, 'FILE_DELETED');
  }

  private async deleteStoredFile(record: OperationRecord, user: GatewayUser, action: string) {
    this.assertSchoolAccess(record, user);
    const storageKey = String(record.storageKey ?? '');
    if (storageKey.startsWith('disk://')) {
      const fp = path.join(UPLOAD_DIR, storageKey.slice(7));
      if (existsSync(fp)) await unlink(fp);
    }
    this.store.remove('files', record.id);
    this.store.appendAudit({ action, entityType: 'FileObject', entityId: record.id, beforeJson: record }, user);
    return this.ui.envelope({ deleted: true });
  }

  private assertSchoolAccess(record: OperationRecord, user: GatewayUser): void {
    const schoolId = typeof record.schoolId === 'string' ? record.schoolId : undefined;
    if (schoolId && user.scope !== 'GROUP' && !user.schoolIds?.includes(schoolId)) {
      throw new ForbiddenException('File belongs to another school');
    }
  }

  private isEFileRecord(record: OperationRecord): boolean {
    return record.entityType === 'efile' || (
      record.entityType === 'upload' &&
      record.uploadedByRole === 'MANAGER' &&
      record.folder === 'general'
    );
  }
}
