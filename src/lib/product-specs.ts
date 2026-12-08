const dryClean = { vi: "Giặt khô nhẹ. Treo trên móc bản rộng.", en: "Dry clean gently. Hang on a broad hanger." };
const coolWash = { vi: "Giặt ở 30 °C với màu tương tự. Phơi trong bóng râm.", en: "Wash at 30 °C with similar colors. Air dry in the shade." };
const delicate = { vi: "Giặt tay bằng nước mát. Không vắt xoắn. Phơi trong bóng râm.", en: "Hand wash cold. Do not wring. Air dry in the shade." };
const flatDry = { vi: "Giặt tay bằng nước mát. Trải phẳng khi phơi.", en: "Hand wash cold. Lay flat to dry." };

const linen = { vi: "Dệt trơn", en: "Plain weave" };
const twill = { vi: "Dệt chéo", en: "Twill" };
const jersey = { vi: "Dệt kim jersey", en: "Jersey knit" };
const cotton = { vi: "100% cotton", en: "100% cotton" };
const pureLinen = { vi: "100% lanh", en: "100% linen" };
const linenBlend = { vi: "55% lanh, 45% cotton", en: "55% linen, 45% cotton" };
const tailoring = { vi: "65% polyester, 32% viscose, 3% elastane", en: "65% polyester, 32% viscose, 3% elastane" };
const viscose = { vi: "100% viscose", en: "100% viscose" };
const crepe = { vi: "Dệt crêpe", en: "Crepe weave" };

type Localized = { vi: string; en: string };
type ProductSpec = { sku: string; stock: "in-stock"; composition: Localized; gsm: number; weave: Localized; care: Localized };

function spec(sku: string, composition: Localized, gsm: number, weave: Localized, care: Localized): ProductSpec {
  return { sku: `LTM-${sku}`, stock: "in-stock", composition, gsm, weave, care };
}

const specs: Record<string, ProductSpec> = {
  "brick-blazer": spec("101", tailoring, 265, twill, dryClean),
  "oat-shirt": spec("102", pureLinen, 150, linen, coolWash),
  "graphite-trouser": spec("103", tailoring, 240, twill, delicate),
  "brown-midi": spec("104", { vi: "52% lanh, 48% viscose", en: "52% linen, 48% viscose" }, 185, linen, delicate),
  "chalk-tee": spec("105", cotton, 215, jersey, coolWash),
  "stone-knit": spec("106", { vi: "70% cotton, 30% len", en: "70% cotton, 30% wool" }, 290, { vi: "Dệt kim gân", en: "Rib knit" }, flatDry),
  "sand-overshirt": spec("107", linenBlend, 190, twill, coolWash),
  "ink-blazer": spec("108", { vi: "50% len, 50% polyester", en: "50% wool, 50% polyester" }, 275, twill, dryClean),
  "wine-tee": spec("109", { vi: "96% cotton, 4% elastane", en: "96% cotton, 4% elastane" }, 185, jersey, coolWash),
  "strata-shirt": spec("110", cotton, 125, { vi: "Dệt poplin", en: "Poplin weave" }, coolWash),
  "drift-skirt": spec("201", cotton, 205, twill, coolWash),
  "oat-trouser": spec("202", linenBlend, 220, linen, coolWash),
  "wine-skirt": spec("203", { vi: "100% polyester", en: "100% polyester" }, 155, crepe, delicate),
  "deep-trouser": spec("204", tailoring, 255, twill, delicate),
  "chalk-skirt": spec("205", pureLinen, 200, linen, coolWash),
  "moss-trouser": spec("206", { vi: "60% lyocell, 40% cotton", en: "60% lyocell, 40% cotton" }, 215, twill, delicate),
  "slate-skirt": spec("207", tailoring, 235, twill, delicate),
  "ink-shift": spec("301", { vi: "70% viscose, 30% lanh", en: "70% viscose, 30% linen" }, 185, linen, delicate),
  "brick-dress": spec("302", viscose, 140, { vi: "Dệt satin", en: "Satin weave" }, delicate),
  "ivory-dress": spec("303", pureLinen, 175, linen, coolWash),
  "stone-wrap": spec("304", linenBlend, 190, linen, coolWash),
  "moss-midi": spec("305", { vi: "62% cotton, 35% lyocell, 3% elastane", en: "62% cotton, 35% lyocell, 3% elastane" }, 205, twill, delicate),
  "blue-wrap": spec("306", viscose, 160, crepe, delicate),
  "wine-wrap": spec("307", { vi: "58% viscose, 42% lyocell", en: "58% viscose, 42% lyocell" }, 170, crepe, delicate),
};

export function getProductSpec(id: string) {
  return specs[id];
}
