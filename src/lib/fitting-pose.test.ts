import { describe, expect, it } from "vitest";
import type { GarmentShape, TryOnCategory } from "./catalog";
import { defaultPlacement, frame, photoFrame } from "./fitting-overlay";
import { garmentMesh, poseForGarment, poseFromLandmarks, triangleTransform, type Landmark, type Point } from "./fitting-pose";

function standing() {
  const points = Array.from({ length: 33 }, (): Landmark => ({ x: 0, y: 0, visibility: 0 }));
  function pair(index: number, left: Point, right: Point) {
    points[index] = { ...right, visibility: .95 };
    points[index + 1] = { ...left, visibility: .95 };
  }
  pair(11, { x: .3, y: .25 }, { x: .62, y: .29 });
  pair(13, { x: .24, y: .45 }, { x: .79, y: .47 });
  pair(23, { x: .42, y: .53 }, { x: .65, y: .55 });
  pair(25, { x: .32, y: .73 }, { x: .73, y: .72 });
  pair(27, { x: .23, y: .91 }, { x: .78, y: .89 });
  return points;
}

const bounds = photoFrame({ width: 720, height: 1080 });

describe("landmark anchors", () => {
  it("rejects a torso entirely outside the visible crop of a wide photo", () => {
    const points = standing();
    [11, 12, 23, 24].forEach((i) => { points[i].x -= .29; });
    expect(poseFromLandmarks(points, photoFrame({ width: 2400, height: 900 }))).toBeNull();
  });

  it("accepts a torso still visible when one shoulder is clipped", () => {
    const wide = photoFrame({ width: 2400, height: 900 });
    expect(poseFromLandmarks(standing(), wide)).not.toBeNull();
  });

  it("accepts visible shoulders for a top but not a dress or bottoms when the hips are cropped", () => {
    const points = standing();
    points[23].y += .08;
    points[24].y += .08;
    const chestCrop = photoFrame({ width: 720, height: 2700 });
    const pose = poseFromLandmarks(points, chestCrop)!;
    expect(pose).not.toBeNull();
    expect(poseForGarment(pose, "tops")?.hips[0].y).toBeGreaterThan(frame.height);
    expect(poseForGarment(pose, "bottoms")).toBeNull();
    expect(poseForGarment(pose, "one-pieces")).toBeNull();
  });

  it("infers hips for a top when only the shoulders are detected", () => {
    const points = standing();
    points[23].visibility = points[24].visibility = 0;
    const pose = poseFromLandmarks(points, bounds);
    expect(pose).not.toBeNull();
    expect(poseForGarment(pose!, "tops")?.hips[0].y).toBeGreaterThan(pose!.shoulders[0].y + 100);
    expect(poseForGarment(pose!, "bottoms")).toBeNull();
    expect(poseForGarment(pose!, "one-pieces")).toBeNull();
  });

  it("uses screen order for both sides and maps the photo's crop consistently", () => {
    const pose = poseFromLandmarks(standing(), bounds)!;
    expect(pose.shoulders[0].x).toBe(216);
    expect(pose.shoulders[0].y).toBeCloseTo(201.6);
    expect(pose.shoulders[1].y).toBeGreaterThan(pose.shoulders[0].y);
    expect(pose.elbows![0].x).toBeLessThan(pose.shoulders[0].x);
    expect(pose.knees![1].x).toBeCloseTo(525.6);
    expect(pose.ankles![0].y).toBeGreaterThan(pose.knees![0].y);
  });

  it("rejects an uncertain torso but accepts cropped legs with inferred lower anchors", () => {
    const points = standing();
    points[25].visibility = 0;
    points[27].visibility = 0;
    const pose = poseFromLandmarks(points, bounds)!;
    expect(pose.knees).toBeUndefined();
    expect(pose.ankles).toBeUndefined();
    const placement = defaultPlacement("bottoms");
    const mesh = garmentMesh(pose, "trousers", { width: 235, height: 400 }, placement, placement);
    expect(Math.max(...mesh.flatMap(({ target }) => target.map(({ y }) => y)))).toBeGreaterThan(pose.hips[1].y);
    points[11].visibility = .1;
    expect(poseFromLandmarks(points, bounds)).toBeNull();
    expect(poseFromLandmarks([], bounds)).toBeNull();
  });
});

describe("garment warp", () => {
  const categories = {
    blazer: "tops", shirt: "tops", tee: "tops", trousers: "bottoms", skirt: "bottoms",
    dress: "one-pieces", wrap: "one-pieces",
  } satisfies Record<GarmentShape, TryOnCategory>;

  it.each(Object.entries(categories) as [GarmentShape, TryOnCategory][])(
    "keeps %s mesh cells ordered and facing forward across varied poses", (shape, category) => {
      let seed = 64103;
      function random() {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 2 ** 32;
      }
      const placement = defaultPlacement(category);
      let fitted = 0;
      let clipped = 0;
      for (let i = 0; i < 500; i++) {
        const points = standing();
        for (const index of [11, 12, 13, 14, 23, 24, 25, 26, 27, 28]) {
          points[index].x += (random() - .5) * .55;
          points[index].y += (random() - .5) * .32;
        }
        if (i % 3 === 0) [points[27].x, points[28].x] = [points[28].x, points[27].x];
        if (i % 5 === 0) points[27].x = points[28].x + .001;
        const photo = photoFrame({ width: 720, height: i % 2 ? 900 : 1500 + 1100 * random() });
        const pose = poseFromLandmarks(points, photo);
        const fit = pose && poseForGarment(pose, category);
        if (!fit) continue;
        fitted++;
        if (fit.hips[0].y > frame.height || fit.hips[1].y > frame.height) clipped++;
        const cells = garmentMesh(fit, shape, { width: 200, height: 300 }, placement, placement);
        const grid = new Map<number, Map<number, Point>>();
        for (const { source, target } of cells) {
          const [a, b, c, d] = triangleTransform(source, target)!;
          expect(a * d - b * c).toBeGreaterThan(0);
          source.forEach(({ x, y }, j) => {
            if (!grid.has(y)) grid.set(y, new Map());
            grid.get(y)!.set(x, target[j]);
          });
        }
        const rows = [...grid].sort(([a], [b]) => a - b)
          .map(([, points]) => [...points].sort(([a], [b]) => a - b).map(([, point]) => point));
        rows.forEach((row, y) => row.forEach((point, x) => {
          expect(Number.isFinite(point.x) && Number.isFinite(point.y)).toBe(true);
          if (x) expect(point.x).toBeGreaterThan(row[x - 1].x);
          if (y) expect(point.y).toBeGreaterThan(rows[y - 1][x].y);
        }));
      }
      expect(fitted).toBeGreaterThan(100);
      if (category === "tops") expect(clipped).toBeGreaterThan(5);
    },
  );

  it.each([["blazer", "tops", 280], ["trousers", "bottoms", 840]] as const)(
    "keeps %s at the same scale when the frame clips the lower anchors", (shape, category, anchorY) => {
      const placement = defaultPlacement(category);
      const art = { width: 200, height: 300 };
      for (let offset = 0; offset <= 40; offset += 4) {
        const points = standing();
        points[11].y += offset / 2000;
        points[12].y -= offset / 3000;
        const pose = poseFromLandmarks(points, bounds)!;
        const cropped = { ...bounds, y: bounds.y + frame.height - (anchorY + offset) };
        const cut = poseForGarment(poseFromLandmarks(points, cropped)!, category)!;
        const originalMesh = garmentMesh(pose, shape, art, placement, placement);
        const croppedMesh = garmentMesh(cut, shape, art, placement, placement);
        expect(Math.max(...croppedMesh.flatMap(({ target }) => target.map(({ y }) => y)))).toBeGreaterThan(frame.height);
        croppedMesh.forEach(({ target }, i) => {
          target.forEach(({ x, y }, j) => {
            expect(x).toBeCloseTo(originalMesh[i].target[j].x);
            expect(y - cropped.y + bounds.y).toBeCloseTo(originalMesh[i].target[j].y);
          });
        });
      }
    },
  );

  it("keeps a scaled-down top anchored to the visible shoulders when the hips are off-crop", () => {
    const crop = { ...bounds, y: bounds.y + 650 };
    const pose = poseForGarment(poseFromLandmarks(standing(), crop)!, "tops")!;
    const placement = defaultPlacement("tops");
    const art = { width: 200, height: 300 };
    const full = garmentMesh(pose, "blazer", art, placement, placement);
    const half = garmentMesh(pose, "blazer", art, { ...placement, scale: 50 }, placement);
    const shoulderY = (pose.shoulders[0].y + pose.shoulders[1].y) / 2;
    expect((pose.hips[0].y + pose.hips[1].y) / 2).toBeGreaterThan(frame.height);
    expect(half[0].target[0].y).toBeCloseTo((shoulderY + full[0].target[0].y) / 2);
    expect(half[0].target[0].y).toBeLessThan(frame.height);
  });

  it("keeps the cuffs close to staggered ankles below a wide stance", () => {
    const pose = poseFromLandmarks(standing(), bounds)!;
    pose.knees = [{ x: 90, y: 760 }, { x: 490, y: 760 }];
    pose.ankles = [{ x: 346, y: 790 }, { x: 374, y: 835 }];
    const placement = defaultPlacement("bottoms");
    const mesh = garmentMesh(pose, "trousers", { width: 200, height: 300 }, placement, placement);
    const cuffs = mesh.flatMap(({ source, target }) => target.filter((_, i) => source[i].y === 300));
    expect(Math.max(...cuffs.map(({ y }) => y))).toBeLessThanOrEqual(845);
    for (const { source, target } of mesh) {
      const [a, b, c, d] = triangleTransform(source, target)!;
      expect(a * d - b * c).toBeGreaterThan(0);
    }
  });

  it.each(["crossed", "overlapping"])("keeps trousers triangles oriented with %s ankles", (position) => {
    const pose = poseFromLandmarks(standing(), bounds)!;
    const [left, right] = pose.ankles!;
    pose.ankles = position === "crossed"
      ? [right, left] : [{ ...left, x: right.x }, right];
    const placement = defaultPlacement("bottoms");
    const mesh = garmentMesh(pose, "trousers", { width: 200, height: 300 }, placement, placement);
    for (const { source, target } of mesh) {
      const [a, b, c, d] = triangleTransform(source, target)!;
      expect(a * d - b * c).toBeGreaterThan(0);
    }
  });

  it.each(["dress", "wrap"] as const)("keeps the %s hem below the preceding row with seated knees", (shape) => {
    const pose = poseFromLandmarks(standing(), bounds)!;
    pose.knees = pose.hips.map(({ x, y }) => ({ x, y: y + 8 })) as typeof pose.hips;
    const placement = defaultPlacement("one-pieces");
    const mesh = garmentMesh(pose, shape, { width: 200, height: 300 }, placement, placement);
    for (const { source, target } of mesh) {
      const [a, b, c, d] = triangleTransform(source, target)!;
      expect(a * d - b * c).toBeGreaterThan(0);
    }
  });

  it("follows shoulder tilt and independently maps spread knees, respecting manual placement", () => {
    const pose = poseFromLandmarks(standing(), bounds)!;
    const art = { width: 200, height: 300 };
    const top = defaultPlacement("tops"), bottom = defaultPlacement("bottoms");
    const blazer = garmentMesh(pose, "blazer", art, top, top);
    expect(blazer[0].target[0].y).toBeLessThan(blazer[0].target[1].y);
    const trousers = garmentMesh(pose, "trousers", art, bottom, bottom);
    for (const knee of pose.knees!) {
      expect(trousers.some(({ target }) => target.some(({ x, y }) => Math.hypot(x - knee.x, y - knee.y) < 1e-6))).toBe(true);
    }
    const moved = garmentMesh(pose, "blazer", art, { ...top, x: top.x + 10, y: top.y - 10 }, top);
    expect(moved[0].target[0].x - blazer[0].target[0].x).toBeCloseTo(72);
    expect(moved[0].target[0].y - blazer[0].target[0].y).toBeCloseTo(-90);
  });

  it("maps all three vertices with an affine transform and rejects a degenerate source", () => {
    const source = [{ x: 3, y: 5 }, { x: 20, y: 8 }, { x: 9, y: 32 }] as [Point, Point, Point];
    const target = [{ x: 42, y: 9 }, { x: 50, y: 0 }, { x: 66, y: 30 }] as [Point, Point, Point];
    const [a, b, c, d, e, f] = triangleTransform(source, target)!;
    source.forEach(({ x, y }, i) => {
      expect(a * x + c * y + e).toBeCloseTo(target[i].x);
      expect(b * x + d * y + f).toBeCloseTo(target[i].y);
    });
    expect(triangleTransform([source[0], source[0], source[2]], target)).toBeNull();
  });
});
