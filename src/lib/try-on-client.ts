import { maxPhotoBytes, photoTypes } from "./try-on";

export async function validatePhoto(photo: Blob) {
  if (photo.size > maxPhotoBytes) return "fileSize" as const;
  if (!photoTypes.some((type) => type === photo.type)) return "fileType" as const;
  const bytes = new Uint8Array(await photo.slice(0, 12).arrayBuffer());
  const prefix = (...signature: number[]) => signature.every((value, index) => bytes[index] === value);
  const valid = photo.type === "image/jpeg" ? prefix(255, 216, 255)
    : photo.type === "image/png" ? prefix(137, 80, 78, 71, 13, 10, 26, 10)
      : prefix(82, 73, 70, 70) && bytes[8] === 87 && bytes[9] === 69 && bytes[10] === 66 && bytes[11] === 80;
  if (!valid) return "fileType" as const;
  try {
    const image = await createImageBitmap(photo);
    image.close();
  } catch {
    return "fileType" as const;
  }
  return null;
}
