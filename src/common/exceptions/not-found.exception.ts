import { NotFoundException } from '@nestjs/common';

export class EntityNotFoundException extends NotFoundException {
  public readonly i18nKey = 'exception.ENTITY_NOT_FOUND';
  public readonly i18nArgs: Record<string, string>;

  constructor(entityName: string, identifier: string) {
    super(`${entityName} with identifier '${identifier}' not found`);
    this.i18nArgs = { entity: entityName, identifier };
  }
}
