import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { Media } from "@/types/database";

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp"];
const VIDEO_TYPES = ["video/mp4", "video/webm", "video/ogg"];
const MAX_WIDTH = 1600;

/** Shrinks large photos. GIFs are left alone so they keep their animation. */
async function resize(file: File): Promise<Blob> {
  if (file.type === "image/gif") return file;
  const bitmap = await createImageBitmap(file);
  if (bitmap.width <= MAX_WIDTH) return file;
  const canvas = document.createElement("canvas");
  canvas.width = MAX_WIDTH;
  canvas.height = Math.round((bitmap.height * MAX_WIDTH) / bitmap.width);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not resize the image."))), file.type, 0.86),
  );
}

/** Uploads straight from the browser to Supabase Storage (admin only). */
export async function uploadMedia(file: File, alt = ""): Promise<Media> {
  const isVideo = VIDEO_TYPES.includes(file.type);
  if (!isVideo && !IMAGE_TYPES.includes(file.type)) throw new Error("Use a JPG, PNG, GIF, WebP, MP4, WebM or Ogg file.");
  const body = isVideo ? file : await resize(file);
  const limit = isVideo ? 50 : 10;
  if (body.size > limit * 1024 * 1024) throw new Error(`The file must be under ${limit}MB.`);

  const supabase = createSupabaseBrowserClient();
  const bucket = isVideo ? "videos" : "images";
  const path = `${crypto.randomUUID()}.${file.type.split("/")[1].replace("jpeg", "jpg")}`;
  const { error: uploadError } = await supabase.storage.from(bucket).upload(path, body, { contentType: file.type, cacheControl: "31536000" });
  if (uploadError) throw new Error(uploadError.message);

  const url = supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
  const { data, error } = await supabase
    .from("media")
    .insert({ url, path, alt, type: isVideo ? "video" : "image", filename: file.name, size_bytes: body.size, mime_type: file.type })
    .select("*")
    .single();
  if (error) {
    await supabase.storage.from(bucket).remove([path]);
    throw new Error(error.message);
  }
  return data;
}

export async function deleteMedia(media: Media) {
  const supabase = createSupabaseBrowserClient();
  const path = media.path || media.url.split("/").pop()!;
  const { error: storageError } = await supabase.storage.from(media.type === "video" ? "videos" : "images").remove([path]);
  if (storageError) throw new Error(storageError.message);
  const { error } = await supabase.from("media").delete().eq("id", media.id);
  if (error) throw new Error(error.message);
}
