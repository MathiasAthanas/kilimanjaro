import { IsArray, IsDateString, IsNumber, IsOptional, IsString, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateBankAccountDto {
  @IsString() code!: string;
  @IsString() name!: string;
  @IsString() bankName!: string;
  @IsString() accountNumber!: string;
  @IsOptional() @IsString() currency?: string;
  @IsOptional() @IsNumber() openingBalance?: number;
}

export class CreateReconciliationDto {
  @IsString() bankAccountId!: string;
  @IsDateString() statementDate!: string;
  @IsNumber() statementEndingBalance!: number;
  @IsOptional() @IsString() notes?: string;
}

export class CreateStatementLineDto {
  @IsDateString() transactionDate!: string;
  @IsString() description!: string;
  @IsOptional() @IsString() referenceNumber?: string;
  @IsNumber() amount!: number;
}

export class AddStatementLinesDto {
  @IsArray() @ValidateNested({ each: true }) @Type(() => CreateStatementLineDto)
  lines!: CreateStatementLineDto[];
}

export class MatchStatementLineDto {
  @IsString() ledgerEntryId!: string;
}
