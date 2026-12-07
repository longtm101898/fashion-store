import { sizes, type Size } from "./catalog";

export const measurements = { height: { min: 130, max: 210 }, weight: { min: 35, max: 180 } };

export const sizeGuide: Record<Size, { chest: string; waist: string; hip: string }> = {
  XS: { chest: "78–83", waist: "60–65", hip: "84–89" },
  S: { chest: "84–89", waist: "66–71", hip: "90–95" },
  M: { chest: "90–95", waist: "72–77", hip: "96–101" },
  L: { chest: "96–102", waist: "78–84", hip: "102–108" },
  XL: { chest: "103–110", waist: "85–92", hip: "109–116" },
};

export function suggestSize(height: number, weight: number): Size | null {
  if (!Number.isFinite(height) || !Number.isFinite(weight)
    || height < measurements.height.min || height > measurements.height.max
    || weight < measurements.weight.min || weight > measurements.weight.max) return null;

  const weightAtReferenceHeight = weight * (170 / height) ** 2;
  const weightIndex = [49, 58, 70, 83].findIndex((threshold) => weightAtReferenceHeight <= threshold);
  const heightIndex = height < 153 ? 0 : height < 165 ? 1 : height < 176 ? 2 : height < 186 ? 3 : 4;
  return sizes[Math.round(((weightIndex === -1 ? 4 : weightIndex) * 2 + heightIndex) / 3)];
}
