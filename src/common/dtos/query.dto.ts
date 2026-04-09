import { PaginationDto } from './pagination.dto';

export class BaseQueryDto extends PaginationDto {
  search?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}
