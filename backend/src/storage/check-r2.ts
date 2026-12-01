import { ListObjectsV2Command } from "@aws-sdk/client-s3";

import { env } from "../config/env.js";
import { r2Client } from "./r2-client.js";

async function checkR2() {
  try {
    const result = await r2Client.send(
      new ListObjectsV2Command({
        Bucket: env.R2_BUCKET_NAME,
        MaxKeys: 1,
      }),
      {
        abortSignal: AbortSignal.timeout(15000),
      },
    );

    console.log("Cloudflare R2 connected successfully");

    console.log({
      bucket: env.R2_BUCKET_NAME,
      statusCode: result.$metadata.httpStatusCode,
      returnedObjects: result.KeyCount ?? 0,
    });
  } catch (error) {
    console.error(
      "Cloudflare R2 connectivity check failed:",
      error instanceof Error
        ? `${error.name}: ${error.message}`
        : "Unknown error",
    );

    process.exitCode = 1;
  } finally {
    r2Client.destroy();
  }
}

void checkR2();
