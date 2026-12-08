import samples from "../data/fitting-ai.json";
import { getProduct, productColors } from "./catalog";
import { layerOrder, type Outfit } from "./fitting-overlay";

const manifest: Partial<Record<string, { color: string; src: string }>> = samples;

export function aiSampleFor(outfit: Outfit) {
  const categories = layerOrder(outfit);
  if (categories.length !== 1) return;
  const choice = outfit[categories[0]]!;
  const product = getProduct(choice.id);
  const sample = manifest[choice.id];
  if (product && sample?.color === productColors(product)[Number(choice.alternate)].id) return sample.src;
}
