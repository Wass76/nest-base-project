import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

@Injectable()
export class QueryBuilderService {
  buildMultilingualSearch(searchTerm: string, fields: string[]): any[] {
    if (!searchTerm || searchTerm.trim().length === 0 || fields.length === 0) {
      return [];
    }

    const trimmedSearch = searchTerm.trim().toLowerCase();
    const searchConditions: any[] = [];

    fields.forEach((field) => {
      searchConditions.push(
        {
          [field]: {
            path: ['en'],
            string_contains: trimmedSearch,
          },
        } as any,
        {
          [field]: {
            path: ['ar'],
            string_contains: trimmedSearch,
          },
        } as any,
      );
    });

    return searchConditions;
  }

  buildStringSearch(
    searchTerm: string,
    fields: string[],
  ): Prisma.StringFilter | undefined {
    if (!searchTerm || searchTerm.trim().length === 0) {
      return undefined;
    }

    const trimmedSearch = searchTerm.trim();

    if (fields.length === 1) {
      return {
        contains: trimmedSearch,
        mode: 'insensitive',
      };
    }

    return {
      OR: fields.map((field) => ({
        [field]: {
          contains: trimmedSearch,
          mode: 'insensitive',
        },
      })),
    } as any;
  }

  buildCombinedSearch(
    searchTerm: string,
    multilingualFields: string[] = [],
    stringFields: string[] = [],
  ): Prisma.StringFilter | { OR: any[] } | undefined {
    if (!searchTerm || searchTerm.trim().length === 0) {
      return undefined;
    }

    const conditions: any[] = [];

    if (multilingualFields.length > 0) {
      const multilingualSearch = this.buildMultilingualSearch(
        searchTerm,
        multilingualFields,
      );
      if (multilingualSearch) {
        conditions.push(multilingualSearch);
      }
    }

    if (stringFields.length > 0) {
      stringFields.forEach((field) => {
        conditions.push({
          [field]: {
            contains: searchTerm.trim(),
            mode: 'insensitive',
          },
        });
      });
    }

    if (conditions.length === 0) {
      return undefined;
    }

    if (conditions.length === 1) {
      return conditions[0];
    }

    return { OR: conditions };
  }

  buildOrderBy(
    sortBy?: string,
    sortOrder?: 'asc' | 'desc',
    allowedFields: string[] = ['id'],
    defaultField: string = 'id',
  ): Prisma.JsonObject | Record<string, 'asc' | 'desc'> {
    const field =
      sortBy && allowedFields.includes(sortBy) ? sortBy : defaultField;
    const order = sortOrder === 'desc' ? 'desc' : 'asc';

    return { [field]: order };
  }

  sanitizePagination(
    limit?: number,
    skip?: number,
  ): { take: number; skip: number } {
    const take = limit && limit > 0 && limit <= 1000 ? limit : 10;
    const skipValue = skip && skip >= 0 ? skip : 0;

    return { take, skip: skipValue };
  }
}
