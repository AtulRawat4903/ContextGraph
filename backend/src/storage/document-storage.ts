export interface DocumentStorage {
  write(key: string, content: Buffer, contentType: string): Promise<void>;

  remove(key: string): Promise<void>;
}
