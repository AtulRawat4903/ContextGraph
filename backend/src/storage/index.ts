import { env } from "../config/env.js";

import { r2Client } from "./r2-client.js";

import { createR2DocumentStorage } from "./r2-document-storage.js";

export const documentStorage = createR2DocumentStorage(
  r2Client,
  env.R2_BUCKET_NAME,
);
