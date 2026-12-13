import { PutObjectCommand, S3Client, GetObjectCommand } from "@aws-sdk/client-s3";
import { Injectable } from "@nestjs/common";
import { randomBytes } from "crypto";
import { mkdir, readFile, writeFile } from "fs/promises";
import { dirname, resolve } from "path";
import { env, integrationStatus } from "../config/env";

@Injectable()
export class StorageService {
  async save(bytes: Buffer, extension: string, mime: string): Promise<string> {
    const key = `${new Date().getUTCFullYear()}/${randomBytes(16).toString("hex")}${extension}`;
    if (integrationStatus().s3) {
      const client = this.client();
      await client.send(new PutObjectCommand({ Bucket: env.S3_BUCKET, Key: key, Body: bytes, ContentType: mime }));
      return key;
    }
    const destination = this.localPath(key);
    await mkdir(dirname(destination), { recursive: true });
    await writeFile(destination, bytes);
    return key;
  }

  async read(key: string): Promise<Buffer> {
    if (key.includes("..")) throw new Error("Invalid file.");
    if (integrationStatus().s3) {
      const response = await this.client().send(new GetObjectCommand({ Bucket: env.S3_BUCKET, Key: key }));
      const body = response.Body;
      if (!body) throw new Error("File missing.");
      return Buffer.from(await body.transformToByteArray());
    }
    return readFile(this.localPath(key));
  }

  private localPath(key: string) {
    const root = resolve(process.cwd(), env.STORAGE_LOCAL_PATH);
    const destination = resolve(root, key);
    if (!destination.startsWith(root)) throw new Error("Invalid file.");
    return destination;
  }

  private client() {
    return new S3Client({
      region: env.S3_REGION || "us-east-1",
      endpoint: env.S3_ENDPOINT || undefined,
      forcePathStyle: Boolean(env.S3_ENDPOINT),
      credentials: { accessKeyId: env.S3_ACCESS_KEY, secretAccessKey: env.S3_SECRET_KEY },
    });
  }
}
