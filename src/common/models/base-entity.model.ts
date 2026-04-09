export abstract class BaseEntityModel {
  id!: string;
  createdAt!: Date;
  updatedAt!: Date;
}

export function stampNew<T extends BaseEntityModel>(entity: T): T {
  const now = new Date();
  entity.id = cryptoRandomId();
  entity.createdAt = now;
  entity.updatedAt = now;
  return entity;
}

export function touch<T extends BaseEntityModel>(entity: T): T {
  entity.updatedAt = new Date();
  return entity;
}

function cryptoRandomId(): string {
  const g: any = global as unknown as { crypto?: { randomUUID: () => string } };
  if (g?.crypto?.randomUUID) {
    return g.crypto.randomUUID();
  }
  return 'id-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
}
