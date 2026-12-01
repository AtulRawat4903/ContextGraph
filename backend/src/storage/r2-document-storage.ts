import {
  DeleteObjectCommand,
  PutObjectCommand,
  type S3Client,
} from "@aws-sdk/client-s3";

import type { DocumentStorage } from "./document-storage.js";

const storageKeyPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export function createR2DocumentStorage(
  client: S3Client,
  bucketName: string,
): DocumentStorage {
  function validateStorageKey(key: string): void {
    if (key.length !== 36 || !storageKeyPattern.test(key)) {
      throw new Error("Invalid document storage key");
    }
  }

  return {
    async write(key, content, contentType) {
      validateStorageKey(key);

      if (content.length === 0) {
        throw new Error("Document content cannot be empty");
      }

      await client.send(
        new PutObjectCommand({
          Bucket: bucketName,
          Key: key,
          Body: content,
          ContentType: contentType,
          ContentLength: content.length,
          IfNoneMatch: "*",
        }),
        {
          abortSignal: AbortSignal.timeout(30000),
        },
      );
    },

    async remove(key) {
      validateStorageKey(key);

      await client.send(
        new DeleteObjectCommand({
          Bucket: bucketName,
          Key: key,
        }),
        {
          abortSignal: AbortSignal.timeout(30000),
        },
      );
    },
  };
}
