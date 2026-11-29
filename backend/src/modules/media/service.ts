import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID, createHmac, timingSafeEqual } from "node:crypto";
import sharp from "sharp";
import mongoose from "mongoose";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";
import { z } from "zod";
import { Media } from "../../db/models.js";
import type { Config } from "../../config.js";
import { assert } from "../../lib/errors.js";
import { signedMediaUrl } from "../workspace/snapshot.js";
export async function uploadMedia(
  owner: string,
  input: unknown,
  config: Config,
) {
  const body = z
    .object({
      base64: z.string().max(7_000_000),
      mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
      fileName: z.string().max(200),
    })
    .strict()
    .parse(input);
  assert(
    /^[A-Za-z0-9+/]*={0,2}$/.test(body.base64) && body.base64.length % 4 === 0,
    "Invalid base64 image.",
  );
  const buffer = Buffer.from(body.base64, "base64");
  assert(
    buffer.length > 0 && buffer.length <= 5 * 1024 * 1024,
    "Image must be at most 5 MB.",
  );
  let data: Buffer;
  try {
    const image = sharp(buffer, { limitInputPixels: 20_000_000 });
    const metadata = await image.metadata();
    assert(
      ["jpeg", "png", "webp"].includes(metadata.format || "") &&
        `image/${metadata.format === "jpeg" ? "jpeg" : metadata.format}` ===
          body.mimeType,
      "Image content does not match MIME type.",
    );
    data = await image
      .rotate()
      .resize({
        width: 2000,
        height: 2000,
        fit: "inside",
        withoutEnlargement: true,
      })
      .jpeg({ quality: 85 })
      .toBuffer();
  } catch {
    throw new Error("INVALID_IMAGE");
  }
  const id = randomUUID(),
    file = `${id}.jpg`;
  if(config.MEDIA_STORAGE==="mongo"){
    const bucket=new mongoose.mongo.GridFSBucket(mongoose.connection.db!,{bucketName:"media_blobs"});
    const upload=bucket.openUploadStream(file,{metadata:{owner,mime:"image/jpeg"}});
    try{await pipeline(Readable.from([data]),upload);}
    catch(error){await upload.abort().catch(()=>{});throw error;}
    try{await Media.create({_id:id,owner,file,mime:"image/jpeg",storage:"mongo",gridId:String(upload.id)});}
    catch(error){await bucket.delete(upload.id).catch(()=>{});throw error;}
    return {url:signedMediaUrl(id,config)};
  }
  await fs.mkdir(config.MEDIA_ROOT, { recursive: true });
  await fs.writeFile(path.join(config.MEDIA_ROOT, file), data, { flag: "wx" });
  try {
    await Media.create({ _id: id, owner, file, mime: "image/jpeg",storage:"disk" });
  } catch (error) {
    await fs.unlink(path.join(config.MEDIA_ROOT, file));
    throw error;
  }
  return { url: signedMediaUrl(id, config) };
}
export async function canonicalPhoto(
  value: unknown,
  owner: string,
  existing: unknown,
  config: Config,
): Promise<unknown> {
  if (value === undefined || value === "") return value;
  assert(typeof value === "string", "Invalid image URL.");
  let id = "";
  if (value.startsWith("media://")) id = value.slice(8);
  else {
    let url: URL;
    try {
      url = new URL(value);
    } catch {
      throw new Error("INVALID_IMAGE_URL");
    }
    assert(
      url.origin === new URL(config.PUBLIC_BASE_URL).origin,
      "Only uploaded image URLs are supported.",
    );
    id = url.pathname.match(/^\/api\/v1\/media\/([a-f0-9-]{36})$/)?.[1] || "";
  }
  assert(/^[a-f0-9-]{36}$/.test(id), "Invalid image reference.");
  const media = await Media.findById(id).lean();
  assert(
    media && (media.owner === owner || existing === `media://${id}`),
    "Image belongs to another account.",
    403,
  );
  return `media://${id}`;
}
export async function mediaFile(
  id: string,
  expires: string,
  signature: string,
  config: Config,
) {
  assert(
    /^[a-f0-9-]{36}$/.test(id) &&
      /^\d+$/.test(expires) &&
      /^[a-f0-9]{64}$/.test(signature),
    "Invalid media link.",
    403,
  );
  const seconds = Number(expires);
  assert(
    seconds >= Date.now() / 1000 && seconds <= Date.now() / 1000 + 901,
    "Media link expired.",
    403,
  );
  const expected = createHmac("sha256", config.MEDIA_SIGNING_SECRET)
    .update(`${id}:${expires}`)
    .digest();
  assert(
    timingSafeEqual(expected, Buffer.from(signature, "hex")),
    "Invalid media signature.",
    403,
  );
  const row = await Media.findById(id).lean();
  assert(row, "Image not found.", 404);
  if(row.storage==="mongo"){
    assert(row.gridId && mongoose.isValidObjectId(row.gridId),"Image not found.",404);
    const objectId=new mongoose.mongo.ObjectId(row.gridId);
    const bucket=new mongoose.mongo.GridFSBucket(mongoose.connection.db!,{bucketName:"media_blobs"});
    const exists=await bucket.find({_id:objectId}).limit(1).next();
    assert(exists,"Image not found.",404);
    return {stream:bucket.openDownloadStream(objectId),mime:row.mime};
  }
  return { file: path.join(config.MEDIA_ROOT, row.file), mime: row.mime };
}
