import { ArrayMaxSize, IsArray, IsIn, IsOptional, IsString } from 'class-validator';

export const DELETE_SCOPES = ['SELECTED', 'STUDENT', 'CLASS', 'ALL'] as const;
export type DeleteScope = (typeof DELETE_SCOPES)[number];

/**
 * Which invoices to remove for good, with their payments and receipts.
 * SELECTED: the given ids. STUDENT: every invoice of one student. CLASS: every invoice of a class
 * (one id, or several joined by commas). ALL: every invoice in the selected school.
 * termId / academicYearId narrow STUDENT, CLASS and ALL to one term or year.
 */
export class DeleteInvoicesDto {
  @IsIn(DELETE_SCOPES as unknown as string[])
  scope!: DeleteScope;

  @IsOptional() @IsArray() @ArrayMaxSize(5000) @IsString({ each: true }) invoiceIds?: string[];
  @IsOptional() @IsString() studentId?: string;
  @IsOptional() @IsString() classId?: string;
  @IsOptional() @IsString() termId?: string;
  @IsOptional() @IsString() academicYearId?: string;
}
