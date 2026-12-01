import { IsBoolean, IsNotEmpty, IsNumberString, IsOptional, IsString, MaxLength } from 'class-validator';

/** Set (or replace) the discount on one fee line. 0 removes it. */
export class LineDiscountDto {
  @IsNumberString()
  discountAmount!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  discountReason!: string;
}

/** Write off what is still owed on one fee line, or undo that with restore=true. */
export class LineWaiveDto {
  @IsOptional()
  @IsString()
  @MaxLength(300)
  waiverReason?: string;

  @IsOptional()
  @IsBoolean()
  restore?: boolean;
}
