import { BadRequestException } from '@nestjs/common';

export class ForeignKeyConstraintException extends BadRequestException {
  public readonly i18nKey: string;
  public readonly i18nArgs: Record<string, string>;

  constructor(referencedEntity: string, foreignKey?: string) {
    const message = foreignKey
      ? `Invalid reference: ${referencedEntity} with the specified ${foreignKey} does not exist`
      : `Invalid reference: Related ${referencedEntity} does not exist`;
    super(message);
    this.i18nKey = foreignKey
      ? 'exception.FOREIGN_KEY_WITH_FIELD'
      : 'exception.FOREIGN_KEY_WITHOUT_FIELD';
    this.i18nArgs = { entity: referencedEntity, field: foreignKey || '' };
  }
}
