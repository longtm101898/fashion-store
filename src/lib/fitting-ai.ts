import samples from "../data/fitting-ai.json";
import { getProduct, productColors } from "./catalog";
import { layerOrder, type Outfit } from "./fitting-overlay";
import { sampleModel } from "./try-on";

const manifest: Partial<Record<string, { color: string; src: string }>> = samples;

export function aiSampleFor(photo: { personal: boolean; src: string }, outfit: Outfit) {
  if (photo.personal || photo.src !== sampleModel.before) return;
  const categories = layerOrder(outfit);
  if (categories.length !== 1) return;
  const choice = outfit[categories[0]]!;
  const product = getProduct(choice.id);
  const sample = manifest[choice.id];
  if (product && sample?.color === productColors(product)[Number(choice.alternate)].id) return sample.src;
}
