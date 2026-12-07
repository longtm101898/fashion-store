import { getProduct } from "./catalog";

export const fittingPath = "/fitting-room";
export const pollInterval = 2_000;
export const pollTimeout = 60_000;
export const maxPhotoBytes = 8 * 1024 * 1024;
export const photoTypes = ["image/jpeg", "image/png", "image/webp"] as const;
export const sampleModel = { id: "studio-01", before: "/fitting-room/model-before.webp", after: "/fitting-room/model-after.webp" } as const;

export type PhotoReference = { sampleId: typeof sampleModel.id } | { hash: string };
export type TryOnRequest = { photo: PhotoReference; garmentIds: string[] };
export type TryOnStatus = { status: "pending" | "failed" } | { status: "complete"; imageUrl: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

export function readTryOnRequest(value: unknown): TryOnRequest | null {
  if (!isRecord(value) || Object.keys(value).length !== 2) return null;
  const { photo, garmentIds } = value;
  if (!isRecord(photo) || Object.keys(photo).length !== 1) return null;
  let reference: PhotoReference;
  if (photo.sampleId === sampleModel.id) reference = { sampleId: sampleModel.id };
  else if (typeof photo.hash === "string" && /^[a-f0-9]{64}$/.test(photo.hash)) reference = { hash: photo.hash };
  else return null;

  if (!Array.isArray(garmentIds) || garmentIds.length < 1 || garmentIds.length > 2) return null;
  const ids: string[] = [];
  const categories = new Set<string>();
  for (const id of garmentIds) {
    const product = typeof id === "string" ? getProduct(id) : undefined;
    if (!product || categories.has(product.tryOnCategory)) return null;
    categories.add(product.tryOnCategory);
    ids.push(product.id);
  }
  if (categories.has("one-pieces") && ids.length > 1) return null;
  return { photo: reference, garmentIds: ids };
}
