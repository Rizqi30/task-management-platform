import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const COMMENT_SORT_FIELDS = ['createdAt', 'updatedAt'] as const;
export type CommentSortField = (typeof COMMENT_SORT_FIELDS)[number];

export const COMMENT_SORT_ORDERS = ['asc', 'desc'] as const;
export type CommentSortOrder = (typeof COMMENT_SORT_ORDERS)[number];

export const MAX_COMMENT_PAGE_LIMIT = 50;

export class QueryCommentsDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_COMMENT_PAGE_LIMIT)
  limit: number = 10;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @IsUUID()
  userId?: string;

  @IsOptional()
  @IsIn(COMMENT_SORT_FIELDS)
  sortBy: CommentSortField = 'createdAt';

  @IsOptional()
  @IsIn(COMMENT_SORT_ORDERS)
  sortOrder: CommentSortOrder = 'desc';
}