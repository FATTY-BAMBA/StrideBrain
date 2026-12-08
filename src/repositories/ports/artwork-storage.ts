export type UploadGrant = {
  url: string;
  token: string;
  tusEndpoint: string;
  bucket: string;
  path: string;
};
export interface ArtworkStoragePort {
  upload(path: string): Promise<UploadGrant>;
  info(path: string): Promise<{ size: number } | null>;
  download(path: string, originalFileName: string): Promise<string>;
  remove(path: string): Promise<void>;
}
