import { ConflictException } from '@nestjs/common';

export class EntityConflictException extends ConflictException {
  public readonly i18nKey = 'exception.ENTITY_CONFLICT';
  public readonly i18nArgs: Record<string, string>;

  constructor(entityName: string, field?: string, value?: string) {
    if (field && value) {
      super(`${entityName} with ${field} '${value}' already exists`);
    } else {
      super(entityName);
    }
    this.i18nArgs = {
      entity: entityName,
      field: field || '',
      value: value || '',
    };
  }
}
