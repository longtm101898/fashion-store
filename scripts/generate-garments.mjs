import { mkdir, readFile, writeFile } from "node:fs/promises";

const shapes = {
  blazer: [
    "M194 37q46 21 93-1l32 25 61 27q17 7 26 42l38 251-64 16-36-166 14 218q-52 18-117 8-62 11-118-8l13-217-36 165-63-16 39-249q5-31 24-43l64-29z",
    '<path d="M195 37q45 20 92-1l-5 28-43 43-42-43z" fill="var(--deep)"/><path d="m194 31-20 20-15 50 51 31-30 18 59 88V106zM287 30l22 20 15 53-53 30 29 17-61 88V106z" fill="url(#fold)" stroke="var(--deep)" stroke-width="2"/><path d="m149 283 70 2-2 24-69-1zm115 2 67-2 1 25-69 1z" fill="var(--deep)" fill-opacity=".48"/><path d="M239 235v220M132 112q20 39 8 120m207-120q-18 25-7 119M41 359l63 15m274 0 62-15M125 426q45 14 109 9m13 1q50 6 108-10M198 43q42 20 85 0M181 55l-13 43 52 32m79-75 16 43-52 32" class="stitch"/><g fill="var(--light)" stroke="var(--deep)" stroke-width="2"><circle cx="255" cy="255" r="4"/><circle cx="255" cy="317" r="4"/><circle cx="255" cy="378" r="4"/></g>',
  ],
  shirt: [
    "M184 77q56 14 111 0l81 35q20 9 29 41l32 212-61 17-32-145 8 178q-112 29-224 0l8-178-32 145-61-17 32-211q8-31 29-42Z",
    '<path d="m185 72-24 29 50 60 29-35 28 35 50-60-23-29q-54 20-110 0Z" fill="url(#fold)" stroke="var(--deep)" stroke-width="2"/><path d="M232 139v289m16-288v288m54-228h38v46l-20 10-18-10zM44 345l64 18m325-18-64 18m-238 33q105 26 219 0" class="stitch"/><path d="M241 175v194" stroke="var(--deep)" stroke-width="6" stroke-linecap="round" stroke-dasharray=".1 39"/>',
  ],
  tee: [
    "M177 108q61 25 126 0l70 25 60 107-67 44-28-41 8 158q-106 17-211 0l8-158-30 41-67-44 60-107Z",
    '<path d="M177 108q61 25 126 0-3 50-63 50-57 0-63-50Z" fill="var(--deep)" fill-opacity=".42"/><path d="M176 119q8 51 64 51 60 0 63-51m-166 266q108 16 210 0M56 225l67 44m300-44-67 44" class="stitch"/>',
  ],
  trousers: [
    "M137 55q105 8 206 0l28 388-93 2-38-239-39 239-93-2Z",
    '<path d="M138 57q103 9 205 0l2 34q-104 9-209 0Z" fill="url(#fold)"/><path d="M160 88 129 156m192-68 30 68m-124-64v71q0 24 13 39m-62-97-19 322m144-322 17 322m-207 0h90m75 0h89" class="stitch"/><circle cx="240" cy="77" r="5" fill="var(--deep)"/>',
  ],
  skirt: [
    "M152 74q88 9 176 0l69 343q-153 43-314 0Z",
    '<path d="M152 74q88 9 176 0l6 34q-96 13-188 0Z" fill="url(#fold)"/><path d="M166 109 119 428m86-316-21 328m55-325v326m36-329 24 327m16-330 45 319m-272-30q151 42 304 0" class="stitch"/>',
  ],
  dress: [
    "M158 51h39l4 50h78l4-50h39l17 104-29 78 62 205q-132 38-264 0l62-205-29-78Z",
    '<path d="M163 53l-15 100 30 79-59 196m198-375 15 100-30 79 59 196M184 230q56 12 112 0m-166 194q110 31 220 0M203 106h75m-78 133-16 195m96-195 16 195" class="stitch"/>',
  ],
  wrap: [
    "M188 57q47 16 104 0l63 29 59 173-50 15-44-122-12 71 64 209q-132 42-264 0l64-209-12-71-44 122-50-15 59-173Z",
    '<path d="m187 58 53 100 53-100m25 31-110 127m-35 5q61 13 135 0l5 22q-71 14-145 0Z" fill="url(#fold)" stroke="var(--deep)" stroke-width="2"/><path d="M253 231l-9 102 26-18-10-84 49 71 10-23-55-48Z" fill="url(#fold)" stroke="var(--deep)" stroke-width="2"/><path d="m210 246-65 189m171-14q24-4 44-12M76 243l47 15m281-15-47 15" class="stitch"/>',
  ],
};

function blend(hex, color, fraction) {
  return "#" + [1, 3, 5].map((i) => {
    const channel = parseInt(hex.slice(i, i + 2), 16);
    return Math.round(channel * (1 - fraction) + color * fraction).toString(16).padStart(2, "0");
  }).join("");
}

function render({ shape, tone, background }, campaign = false) {
  const [outline, details] = shapes[shape];
  const light = blend(tone, 255, .28);
  const deep = blend(tone, 0, .35);
  const size = campaign ? [720, 660] : [480, 640];
  const displacement = campaign ? "translate(70 30) scale(1.20)" : "translate(37 109) scale(.85)";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size.join(" ")}">
  <style>.stitch{fill:none;stroke:${light};stroke-width:2;stroke-opacity:.74}</style>
  <defs>
    <radialGradient id="paper" cx=".45" cy=".35" r=".75"><stop stop-color="${blend(background, 255, .35)}"/><stop offset="1" stop-color="${background}"/></radialGradient>
    <linearGradient id="fabric" x2="1" y2=".85"><stop stop-color="${light}"/><stop offset=".48" stop-color="${tone}"/><stop offset="1" stop-color="${deep}"/></linearGradient>
    <linearGradient id="fold" x2="1" y2="1"><stop stop-color="${light}"/><stop offset="1" stop-color="${tone}"/></linearGradient>
    <filter id="shadow" x="-.25" y="-.25" width="1.5" height="1.55"><feDropShadow dx="10" dy="15" stdDeviation="13" flood-color="#211d19" flood-opacity=".22"/></filter>
    <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".62" numOctaves="3" seed="11" stitchTiles="stitch"/></filter>
  </defs>
  <rect width="100%" height="100%" fill="url(#paper)"/>
  <rect width="100%" height="100%" filter="url(#grain)" opacity=".055"/>
${campaign ? '  <path d="M107 561V317a253 253 0 1 1 506 0v244Z" fill="none" stroke="#776d63" stroke-opacity=".44"/><path d="M96 561h22m-11-11v22m495-11h22m-11-11v22" stroke="#776d63" stroke-opacity=".52"/>' : ""}
  <g transform="${displacement}" filter="url(#shadow)" style="--deep:${deep};--light:${light}">
    <path d="${outline}" fill="url(#fabric)" stroke="${deep}" stroke-width="2.5"/>
    ${details}
  </g>
</svg>
`;
}

const products = JSON.parse(await readFile(new URL("../src/data/catalog.json", import.meta.url), "utf8"));
const colors = JSON.parse(await readFile(new URL("../src/data/colors.json", import.meta.url), "utf8"));
const folder = new URL("../public/garments/", import.meta.url);
await mkdir(folder, { recursive: true });
await Promise.all(products.flatMap((product) => [
  writeFile(new URL(`${product.id}.svg`, folder), render(product)),
  writeFile(new URL(`${product.id}-alt.svg`, folder), render({ ...product, tone: colors[product.altColor].tone })),
]));
await writeFile(new URL("campaign.svg", folder), render(products[0], true));
