import { expect, test } from "vitest";
import { constrainPlacement, defaultPlacement, frame, layerOrder, layerRect, selectPiece } from "./fitting-overlay";

const top = { id: "brick-blazer", alternate: true };
const bottom = { id: "graphite-trouser", alternate: false };
const dress = { id: "brown-midi", alternate: false };

test("tops overlay bottoms, while dresses replace both and are replaced by separates", () => {
  const outfit = selectPiece(selectPiece({}, "tops", top), "bottoms", bottom);
  expect(outfit).toEqual({ tops: top, bottoms: bottom });
  expect(layerOrder(outfit)).toEqual(["bottoms", "tops"]);
  const onePiece = selectPiece(outfit, "one-pieces", dress);
  expect(onePiece).toEqual({ "one-pieces": dress });
  expect(layerOrder({ ...outfit, ...onePiece })).toEqual(["one-pieces"]);
  expect(selectPiece(onePiece, "tops", top)).toEqual({ tops: top });
  expect(selectPiece(outfit, "bottoms")).toEqual({ tops: top });
});

test("default anchors put the top above the bottom and size a dress across both", () => {
  const art = { width: 100, height: 300 };
  const topRect = layerRect("tops", art, defaultPlacement("tops"));
  const bottomRect = layerRect("bottoms", art, defaultPlacement("bottoms"));
  const dressRect = layerRect("one-pieces", art, defaultPlacement("one-pieces"));
  expect(topRect.y).toBeLessThan(bottomRect.y);
  expect(dressRect.y).toBeLessThanOrEqual(topRect.y);
  expect(dressRect.y + dressRect.height).toBeGreaterThan(bottomRect.y);
  expect(dressRect.width / dressRect.height).toBeCloseTo(1 / 3);
});

test("moving and scaling a layer preserves its aspect ratio and constrains its center", () => {
  const art = { width: 300, height: 200 };
  const original = layerRect("tops", art, defaultPlacement("tops"));
  const placement = constrainPlacement({ x: -4, y: 104, scale: 150 });
  expect(placement).toEqual({ x: 0, y: 100, scale: 150 });
  const result = layerRect("tops", art, placement);
  expect(result.x + result.width / 2).toBe(0);
  expect(result.y + result.height / 2).toBe(frame.height);
  expect(result.width).toBeCloseTo(original.width * 1.5);
  expect(result.height).toBeCloseTo(original.height * 1.5);
});
