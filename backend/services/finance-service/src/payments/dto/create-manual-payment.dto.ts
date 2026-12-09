import { IsDateString, IsNotEmpty, IsNumberString, IsOptional, IsString } from 'class-validator';

export class CreateManualPaymentDto {
  @IsString()
  @IsNotEmpty()
  invoiceId!: string;

  @IsNumberString()
  amount!: string;

  @IsOptional()
  @IsString()
  referenceNumber?: string;

  @IsString()
  @IsNotEmpty()
  payerName!: string;

  @IsOptional()
  @IsString()
  payerPhone?: string;

  @IsDateString()
  @IsNotEmpty()
  paidAt!: string;

  @IsString()
  @IsNotEmpty()
  narration!: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsString()
  supportingDocumentUrl?: string;

  /** Required for every manually recorded payment so it can be reconciled. */
  @IsString()
  @IsNotEmpty()
  bankAccountId!: string;
}
