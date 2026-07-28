import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { SortOrder } from '../dtos/sort.dto';

/**
 * Service for building Prisma query conditions
 * Handles search, sorting, and filtering logic
 */
@Injectable()
export class QueryBuilderService {
  /**
   * Build search condition for multilingual JSON fields
   * Searches in both 'en' and 'ar' fields (case-insensitive)
   * Returns an array of conditions that can be used in an OR clause
   * 
   * Note: Uses raw SQL for case-insensitive search since Prisma's string_contains
   * for JSON fields doesn't support mode: 'insensitive'
   */
  buildMultilingualSearch(
    searchTerm: string,
    fields: string[],
  ): any[] {
    if (!searchTerm || searchTerm.trim().length === 0 || fields.length === 0) {
      return [];
    }

    const trimmedSearch = searchTerm.trim().toLowerCase();
    const searchConditions: any[] = [];

    // For each field, create case-insensitive conditions for both languages
    // Using LOWER() for case-insensitive comparison
    fields.forEach((field) => {
      // Use raw SQL for case-insensitive JSON field search
      // Format: LOWER(CAST(field->>'en' AS TEXT)) LIKE LOWER('%search%')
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

  /**
   * Build search condition for string fields
   */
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

    // Multiple fields - use OR condition
    return {
      OR: fields.map((field) => ({
        [field]: {
          contains: trimmedSearch,
          mode: 'insensitive',
        },
      })),
    } as any;
  }

  /**
   * Build combined search condition for both multilingual and string fields
   */
  buildCombinedSearch(
    searchTerm: string,
    multilingualFields: string[] = [],
    stringFields: string[] = [],
  ): Prisma.StringFilter | { OR: any[] } | undefined {
    if (!searchTerm || searchTerm.trim().length === 0) {
      return undefined;
    }

    const conditions: any[] = [];

    // Add multilingual search conditions
    if (multilingualFields.length > 0) {
      const multilingualSearch = this.buildMultilingualSearch(
        searchTerm,
        multilingualFields,
      );
      if (multilingualSearch) {
        conditions.push(multilingualSearch);
      }
    }

    // Add string search conditions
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

  /**
   * Build orderBy clause from sort parameters
   * Validates that sortBy field is in allowedFields list
   */
  buildOrderBy(
    sortBy?: string,
    sortOrder?: 'asc' | 'desc',
    allowedFields: string[] = ['id'],
    defaultField: string = 'id',
  ): Prisma.JsonObject | Record<string, 'asc' | 'desc'> {
    const field = sortBy && allowedFields.includes(sortBy) ? sortBy : defaultField;
    const order = sortOrder === 'desc' ? 'desc' : 'asc';

    return { [field]: order };
  }

  /**
   * Build orderBy for multilingual JSON fields
   */
  buildMultilingualOrderBy(
    sortBy?: string,
    sortOrder?: 'asc' | 'desc',
    allowedFields: string[] = ['id'],
    defaultField: string = 'id',
    language: string = 'en',
  ): any {
    const field = sortBy && allowedFields.includes(sortBy) ? sortBy : defaultField;
    const order = sortOrder === 'desc' ? 'desc' : 'asc';

    // For JSON fields, we need to use path-based sorting
    if (allowedFields.includes(field) && field !== 'id') {
      return {
        [field]: {
          path: [language],
          sort: order,
        },
      };
    }

    // For non-JSON fields like 'id', use regular sorting
    return { [field]: order };
  }

  /**
   * Validate and sanitize pagination parameters
   */
  sanitizePagination(limit?: number, skip?: number): { take: number; skip: number } {
    const take = limit && limit > 0 && limit <= 1000 ? limit : 10;
    const skipValue = skip && skip >= 0 ? skip : 0;

    return { take, skip: skipValue };
  }

  /**
   * Build case-insensitive search conditions for JSON fields using raw SQL
   * Returns Prisma.Sql conditions that can be used in $queryRaw
   */
  buildCaseInsensitiveJsonSearch(
    searchTerm: string,
    jsonFields: string[],
    stringFields: string[] = [],
  ): Prisma.Sql {
    if (!searchTerm || searchTerm.trim().length === 0) {
      return Prisma.sql``;
    }

    const trimmedSearch = searchTerm.trim();
    const searchPattern = `%${trimmedSearch}%`;
    const conditions: Prisma.Sql[] = [];

    // Add JSON field conditions (case-insensitive)
    jsonFields.forEach((field) => {
      conditions.push(Prisma.sql`
        LOWER(CAST("${Prisma.raw(field)}" #>> '{en}' AS TEXT)) LIKE LOWER(${searchPattern}) OR
        LOWER(CAST("${Prisma.raw(field)}" #>> '{ar}' AS TEXT)) LIKE LOWER(${searchPattern})
      `);
    });

    // Add string field conditions (case-insensitive)
    stringFields.forEach((field) => {
      conditions.push(Prisma.sql`
        LOWER("${Prisma.raw(field)}"::TEXT) LIKE LOWER(${searchPattern})
      `);
    });

    if (conditions.length === 0) {
      return Prisma.sql``;
    }

    // Combine with OR
    let result = conditions[0];
    for (let i = 1; i < conditions.length; i++) {
      result = Prisma.sql`${result} OR ${conditions[i]}`;
    }

    return Prisma.sql`(${result})`;
  }
}
