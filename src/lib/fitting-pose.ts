import type { GarmentShape, TryOnCategory } from "./catalog";
import { frame, type photoFrame, type Placement } from "./fitting-overlay";

export type Point = { x: number; y: number };
export type Landmark = Point & { visibility?: number };
type Pair = [Point, Point];
type Triangle = [Point, Point, Point];
export type Pose = { shoulders: Pair; hips: Pair; elbows?: Pair; knees?: Pair; ankles?: Pair };
export type Mesh = { source: Triangle; target: Triangle }[];

const add = (a: Point, b: Point) => ({ x: a.x + b.x, y: a.y + b.y });
const sub = (a: Point, b: Point) => ({ x: a.x - b.x, y: a.y - b.y });
const times = (a: Point, scale: number) => ({ x: a.x * scale, y: a.y * scale });
const mix = (a: Point, b: Point, progress: number) => add(a, times(sub(b, a), progress));
const middle = (pair: Pair) => mix(...pair, .5);
const length = (p: Point) => Math.hypot(p.x, p.y);
const project = (point: Point, axis: Point) => point.x * axis.x + point.y * axis.y;
const inFrame = ({ x, y }: Point) => x >= 0 && x <= frame.width && y >= 0 && y <= frame.height;

function spaceRow(above: Point[], below: Point[]): Point[] {
  const yAt = (left: Point, right: Point, x: number) =>
    left.y + (right.y - left.y) * (x - left.x) / (right.x - left.x);
  let shift = 0;
  for (let i = 1; i < above.length; i++) {
    const [a, b, c, d] = [above[i - 1], above[i], below[i - 1], below[i]];
    shift = Math.max(shift, yAt(a, b, c.x) - c.y + 2, b.y - yAt(c, d, b.x) + 2);
  }
  return below.map(({ x, y }) => ({ x, y: y + shift }));
}

export function poseFromLandmarks(points: readonly Landmark[], photo: ReturnType<typeof photoFrame>): Pose | null {
  const reversed = points[11]?.x > points[12]?.x;
  function pair(index: number, confidence: number): Pair | undefined {
    const first = points[index], second = points[index + 1];
    if (![first, second].every((point) => point && (point.visibility ?? 1) >= confidence
      && Number.isFinite(point.x) && Number.isFinite(point.y)
      && point.x >= -.25 && point.x <= 1.25 && point.y >= -.15 && point.y <= 1.35)) return;
    const map = (point: Point) => ({ x: photo.x + point.x * photo.width, y: photo.y + point.y * photo.height });
    return reversed ? [map(second), map(first)] : [map(first), map(second)];
  }
  const shoulders = pair(11, .5);
  const hips = pair(23, .5);
  if (!shoulders || !hips) return null;
  if (!inFrame(middle(shoulders)) && !inFrame(middle(hips))) return null;
  const across = sub(shoulders[1], shoulders[0]);
  const torso = sub(middle(hips), middle(shoulders));
  if (length(across) < 32 || torso.y < 55 || across.x < length(across) * .5
    || hips[0].x >= hips[1].x) return null;
  return { shoulders, hips, elbows: pair(13, .45), knees: pair(25, .42), ankles: pair(27, .42) };
}

export function poseForGarment(pose: Pose, category: TryOnCategory): Pose | null {
  const shoulder = middle(pose.shoulders), hip = middle(pose.hips);
  if (category !== "bottoms" && !inFrame(shoulder)) return null;
  if (inFrame(hip)) return pose;
  if (category !== "tops") return null;
  const delta = sub(hip, shoulder);
  const end = Math.min(1,
    hip.x < 0 ? -shoulder.x / delta.x : hip.x > frame.width ? (frame.width - shoulder.x) / delta.x : 1,
    hip.y > frame.height ? (frame.height - shoulder.y) / delta.y : 1);
  const offset = sub(mix(shoulder, hip, end), hip);
  return { ...pose, hips: [add(pose.hips[0], offset), add(pose.hips[1], offset)] };
}

function torsoRows(pose: Pose, shape: GarmentShape): [number, Point[]][] {
  const shoulder = middle(pose.shoulders), hip = middle(pose.hips);
  const torso = sub(hip, shoulder);
  const shoulderWidth = length(sub(pose.shoulders[1], pose.shoulders[0]));
  const shoulderAxis = times(sub(pose.shoulders[1], pose.shoulders[0]), 1 / shoulderWidth);
  const hipAxis = times(sub(pose.hips[1], pose.hips[0]), 1 / length(sub(pose.hips[1], pose.hips[0])));
  const hipWidth = Math.max(shoulderWidth * .71, length(sub(pose.hips[1], pose.hips[0])) * 1.3);
  const onePiece = shape === "dress" || shape === "wrap";
  const longSleeve = shape === "blazer" || shape === "shirt" || shape === "wrap";
  const arm = (side: 0 | 1, center: Point) => {
    const offset = pose.elbows ? Math.abs(project(sub(pose.elbows[side], center), shoulderAxis)) : shoulderWidth * .72;
    return Math.max(shoulderWidth * .62, Math.min(shoulderWidth * .99, offset + shoulderWidth * .13));
  };
  const row = (progress: number, inner: number, outer: number, arms = false) => {
    const center = mix(shoulder, hip, progress);
    const axis = mix(shoulderAxis, hipAxis, Math.min(1, Math.max(0, progress)));
    const left = arms ? arm(0, center) : outer;
    const right = arms ? arm(1, center) : outer;
    return [-left, -inner, 0, inner, right].map((x) => add(center, times(axis, x)));
  };
  if (onePiece) {
    const knee = pose.knees && middle(pose.knees);
    const lengthBelowHip = knee && knee.y > hip.y ? Math.min(length(torso) * 1.3, (knee.y - hip.y) * .88) : length(torso) * .98;
    const hem = add(hip, times(torso, lengthBelowHip / length(torso)));
    const hemAxis = mix(hipAxis, { x: 1, y: 0 }, .65);
    const lower = row(1.22, hipWidth * .35, hipWidth * .7);
    const hemRow = [-.8, -.4, 0, .4, .8].map((x) => add(hem, times(hemAxis, x * hipWidth)));
    return [
      [0, row(-.045, shoulderWidth * .36, shoulderWidth * (longSleeve ? .86 : .62))],
      [.28, row(.33, shoulderWidth * .31, shoulderWidth * .66, longSleeve)],
      [.53, row(.74, hipWidth * .29, hipWidth * .55, longSleeve)],
      [.76, lower],
      [1, spaceRow(lower, hemRow)],
    ];
  }
  return [
    [0, row(-.05, shoulderWidth * .43, shoulderWidth * .9)],
    [.25, row(.24, shoulderWidth * .36, shoulderWidth * .76)],
    [.55, row(.58, hipWidth * .34, shoulderWidth * .71, longSleeve)],
    [.84, row(.91, hipWidth * .35, shoulderWidth * (longSleeve ? .83 : .65), longSleeve)],
    [1, row(1.04, hipWidth * .36, shoulderWidth * (longSleeve ? .82 : .64))],
  ];
}

function lowerRows(pose: Pose, trousers: boolean): [number, Point[]][] {
  const hips = middle(pose.hips);
  const across = sub(pose.hips[1], pose.hips[0]);
  const hipWidth = length(across);
  const axis = times(across, 1 / hipWidth);
  const torso = sub(hips, middle(pose.shoulders));
  const down = times(torso, 1 / length(torso));
  const waist = mix(hips, middle(pose.shoulders), .19);
  const knees = pose.knees && middle(pose.knees).y > hips.y + 30
    ? pose.knees : pose.hips.map((point) => add(point, times(down, length(torso) * .96))) as Pair;
  const ankles = pose.ankles && middle(pose.ankles).y > middle(knees).y + 25
    ? pose.ankles : knees.map((point, i) => add(point, sub(point, pose.hips[i]))) as Pair;
  const band = (center: Point, width: number) => [-1, -.5, 0, .5, 1].map((x) => add(center, times(axis, width * x)));
  const legs = (pair: Pair, width: number) => {
    const [first, second] = pair[0].x <= pair[1].x ? pair : [pair[1], pair[0]];
    const center = middle(pair);
    const left = { ...first, x: Math.min(first.x, center.x - 1) };
    const right = { ...second, x: Math.max(second.x, center.x + 1) };
    return [add(left, times(axis, -width)), left, center, right, add(right, times(axis, width))];
  };
  if (trousers) {
    const kneeWidth = Math.max(hipWidth * .20, length(sub(knees[1], knees[0])) * .14);
    const hipRow = band(hips, hipWidth * .83);
    const kneeRow = spaceRow(hipRow, legs(knees, kneeWidth));
    const ankleRow = legs(ankles, kneeWidth * .78);
    const spacedAnkles = spaceRow(kneeRow, ankleRow);
    const cuffLimit = Math.max(ankles[0].y, ankles[1].y) + 8;
    const cuffRow = spacedAnkles.every(({ y }) => y <= cuffLimit) ? spacedAnkles
      : spaceRow(kneeRow, ankleRow.map(({ x }) => ({ x, y: middle(ankles).y })))
        .map(({ x, y }) => ({ x, y: Math.min(y, cuffLimit) }));
    return [
      [0, band(waist, hipWidth * .75)],
      [.22, hipRow],
      [.56, kneeRow],
      [1, cuffRow],
    ];
  }
  return [
    [0, band(waist, hipWidth * .69)],
    [.25, band(hips, hipWidth * .79)],
    [.65, band(mix(hips, middle(knees), .48), hipWidth * .92)],
    [1, band(mix(hips, middle(knees), .92), hipWidth * 1.06)],
  ];
}

export function garmentMesh(pose: Pose, shape: GarmentShape, art: { width: number; height: number }, placement: Placement, defaults: Placement): Mesh {
  const rows = shape === "trousers" || shape === "skirt" ? lowerRows(pose, shape === "trousers") : torsoRows(pose, shape);
  const pivot = middle(pose.hips);
  const move = (point: Point) => add(mix(pivot, point, placement.scale / 100), {
    x: (placement.x - defaults.x) * frame.width / 100, y: (placement.y - defaults.y) * frame.height / 100,
  });
  const mesh: Mesh = [];
  for (let i = 1; i < rows.length; i++) {
    const [top, a] = rows[i - 1], [bottom, b] = rows[i];
    for (let j = 1; j < a.length; j++) {
      const left = art.width * (j - 1) / (a.length - 1), right = art.width * j / (a.length - 1);
      const tl = { x: left, y: top * art.height }, tr = { x: right, y: top * art.height };
      const bl = { x: left, y: bottom * art.height }, br = { x: right, y: bottom * art.height };
      const [p, q, r, s] = [a[j - 1], a[j], b[j - 1], b[j]].map(move);
      mesh.push({ source: [tl, tr, bl], target: [p, q, r] }, { source: [tr, br, bl], target: [q, s, r] });
    }
  }
  return mesh;
}

export function triangleTransform(source: Triangle, target: Triangle): [number, number, number, number, number, number] | null {
  const [s, t, u] = source;
  const [p, q, r] = target;
  const v = sub(t, s), w = sub(u, s), m = sub(q, p), n = sub(r, p);
  const det = v.x * w.y - v.y * w.x;
  if (Math.abs(det) < 1e-6) return null;
  const a = (m.x * w.y - n.x * v.y) / det;
  const b = (m.y * w.y - n.y * v.y) / det;
  const c = (n.x * v.x - m.x * w.x) / det;
  const d = (n.y * v.x - m.y * w.x) / det;
  return [a, b, c, d, p.x - a * s.x - c * s.y, p.y - b * s.x - d * s.y];
}
