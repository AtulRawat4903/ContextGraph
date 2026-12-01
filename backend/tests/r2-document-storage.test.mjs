import { test, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Buffer } from "node:buffer";

import { GetObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";

import { env } from "../dist/config/env.js";
import { r2Client } from "../dist/storage/r2-client.js";
import { documentStorage } from "../dist/storage/index.js";

after(() => {
  r2Client.destroy();
});

test("rejects invalid storage keys", async () => {
  const invalidKeys = [
    "../outside.txt",
    "incident-report.pdf",
    "not-a-uuid",
    "",
  ];

  for (const key of invalidKeys) {
    await assert.rejects(
      documentStorage.write(key, Buffer.from("Test"), "text/plain"),
      /Invalid document storage key/,
    );

    await assert.rejects(
      documentStorage.remove(key),
      /Invalid document storage key/,
    );
  }
});

test("rejects empty document content", async () => {
  await assert.rejects(
    documentStorage.write(randomUUID(), Buffer.alloc(0), "text/plain"),
    /Document content cannot be empty/,
  );
});

test("R2 document storage lifecycle", async (t) => {
  const key = randomUUID();

  const content = Buffer.from("ContextGraph R2 integration test");

  console.log("Test object key:", key);

  await documentStorage.write(key, content, "text/plain");

  t.after(async () => {
    await documentStorage.remove(key);
  });

  async function retrieveContent() {
    const result = await r2Client.send(
      new GetObjectCommand({
        Bucket: env.R2_BUCKET_NAME,
        Key: key,
      }),
      {
        abortSignal: AbortSignal.timeout(15000),
      },
    );

    assert.ok(result.Body);

    assert.equal(result.ContentType, "text/plain");

    return Buffer.from(await result.Body.transformToByteArray());
  }

  await t.test("stores the correct content", async () => {
    const storedContent = await retrieveContent();

    assert.deepEqual(storedContent, content);
  });

  await t.test("prevents object overwrites", async () => {
    await assert.rejects(
      documentStorage.write(
        key,
        Buffer.from("Overwritten content"),
        "text/plain",
      ),
      (error) => {
        return error?.$metadata?.httpStatusCode === 412;
      },
    );

    const storedContent = await retrieveContent();

    assert.deepEqual(storedContent, content);
  });

  await t.test("removes the stored object", async () => {
    await documentStorage.remove(key);

    await assert.rejects(
      r2Client.send(
        new HeadObjectCommand({
          Bucket: env.R2_BUCKET_NAME,
          Key: key,
        }),
        {
          abortSignal: AbortSignal.timeout(15000),
        },
      ),
      (error) => {
        return error?.$metadata?.httpStatusCode === 404;
      },
    );
  });

  await t.test("supports repeated deletion", async () => {
    await assert.doesNotReject(documentStorage.remove(key));
  });
});
