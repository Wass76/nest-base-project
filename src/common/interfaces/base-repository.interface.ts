export interface BaseRepository<T extends { id: string }> {
  findAll(): Promise<T[]>;
  findById(id: string): Promise<T | undefined>;
  create(entity: Omit<T, 'id' | 'createdAt' | 'updatedAt'>): Promise<T>;
  update(id: string, partial: Partial<T>): Promise<T | undefined>;
  delete(id: string): Promise<boolean>;
}
