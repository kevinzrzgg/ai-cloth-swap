// Outfit presets: garment silhouettes drawn in code (SVG paths painted on a
// canvas) that the free on-device swap can fit on the photo, exactly like an
// uploaded garment photo. No photos, no network — the free tier stays
// on-device, and every label a visitor sees comes from the tool's strings.

export type PresetCategory = "tops" | "dresses" | "outerwear";

export type Preset = {
  id: string;
  label: string;
  category: PresetCategory;
  /** Default colour, one of PRESET_COLOURS. */
  colourName: string;
  /** Words a visitor might type that this preset answers to. */
  keywords: string[];
  /** Silhouette path in a 100x120 box. */
  body: string;
  /** Seam, collar and placket strokes drawn over the body. */
  details?: string[];
};

/** Colour words the matcher understands, and the hexes they draw in. */
export const PRESET_COLOURS: Record<string, string> = {
  red: "#B03A48",
  burgundy: "#7C2438",
  pink: "#D96C8C",
  orange: "#C8742E",
  yellow: "#D9A72B",
  green: "#3E7C4F",
  olive: "#6B7A3A",
  blue: "#3E6FA8",
  navy: "#24365C",
  denim: "#4A6E96",
  purple: "#6B4E8E",
  brown: "#7A5230",
  beige: "#D8C6A4",
  cream: "#EFE6D4",
  white: "#E8E1D3",
  grey: "#8A8A8A",
  charcoal: "#43434A",
  black: "#2E2E33",
};

export const PRESETS: Preset[] = [
  // --- tops ---
  {
    id: "crew-tee", label: "Crew neck tee", category: "tops", colourName: "blue",
    keywords: ["tee", "t-shirt", "tshirt", "t shirt", "crew", "top", "shirt", "casual"],
    body: "M31 13 C37 8 63 8 69 13 L85 24 L93 47 L77 53 L70 43 L70 105 C57 110 43 110 30 105 L30 43 L23 53 L7 47 L15 24 Z",
    details: ["M30 100 C43 105 57 105 70 100"],
  },
  {
    id: "vneck-tee", label: "V-neck tee", category: "tops", colourName: "burgundy",
    keywords: ["v-neck", "vneck", "v neck", "tee", "t-shirt", "tshirt", "top"],
    body: "M31 13 L44 9 L50 27 L56 9 L69 13 L85 24 L93 47 L77 53 L70 43 L70 105 C57 110 43 110 30 105 L30 43 L23 53 L7 47 L15 24 Z",
  },
  {
    id: "tank-top", label: "Tank top", category: "tops", colourName: "pink",
    keywords: ["tank", "sleeveless", "vest", "camisole", "top", "summer"],
    body: "M36 9 C42 20 58 20 64 9 L71 17 L69 38 L69 104 C56 109 44 109 31 104 L31 38 L29 17 Z",
  },
  {
    id: "long-sleeve-tee", label: "Long sleeve top", category: "tops", colourName: "olive",
    keywords: ["long sleeve", "long-sleeve", "longsleeve", "sleeve", "top", "shirt", "warm"],
    body: "M31 13 C37 8 63 8 69 13 L84 22 L95 88 L77 92 L70 56 L70 105 C57 110 43 110 30 105 L30 56 L23 92 L5 88 L16 22 Z",
  },
  {
    id: "button-shirt", label: "Button shirt", category: "tops", colourName: "cream",
    keywords: ["button", "button-up", "shirt", "collar", "polo", "office", "formal", "top"],
    body: "M32 12 L46 9 L50 20 L54 9 L68 12 L84 23 L92 45 L77 51 L70 41 L70 103 C57 108 43 108 30 103 L30 41 L23 51 L8 45 L16 23 Z",
    details: ["M50 22 L50 102", "M42 10 L50 20 L58 10"],
  },
  {
    id: "crop-top", label: "Crop top", category: "tops", colourName: "red",
    keywords: ["crop", "cropped", "midriff", "top"],
    body: "M31 14 C37 9 63 9 69 14 L84 25 L92 46 L77 52 L70 42 L70 72 C57 77 43 77 30 72 L30 42 L23 52 L7 46 L15 25 Z",
  },
  {
    id: "hoodie", label: "Hoodie", category: "tops", colourName: "grey",
    keywords: ["hoodie", "hood", "sweatshirt", "pullover", "casual", "sport", "top"],
    body: "M29 15 C36 9 64 9 71 15 L85 26 L93 48 L77 54 L71 44 L71 106 C57 111 43 111 29 106 L29 44 L23 54 L7 48 L15 26 Z",
    details: ["M33 14 C36 4 64 4 67 14", "M45 20 L45 34", "M55 20 L55 34", "M36 86 C43 90 57 90 64 86"],
  },
  {
    id: "blouse", label: "Blouse", category: "tops", colourName: "beige",
    keywords: ["blouse", "flowy", "work", "office", "top", "shirt"],
    body: "M32 12 C38 7 62 7 68 12 L87 24 L93 42 L78 48 L70 38 L73 107 C57 113 43 113 27 107 L30 38 L22 48 L7 42 L13 24 Z",
  },
  {
    id: "sweater", label: "Sweater", category: "tops", colourName: "green",
    keywords: ["sweater", "jumper", "knit", "pullover", "wool", "warm", "top"],
    body: "M29 14 C36 8 64 8 71 14 L86 25 L94 48 L78 54 L71 44 L71 104 C57 109 43 109 29 104 L29 44 L22 54 L6 48 L14 25 Z",
    details: ["M29 97 L71 97", "M22 51 L6 45", "M78 51 L94 45"],
  },
  {
    id: "turtleneck", label: "Turtleneck", category: "tops", colourName: "charcoal",
    keywords: ["turtleneck", "turtle", "roll neck", "rollneck", "high neck", "top"],
    body: "M38 3 L62 3 L62 15 L38 15 Z M31 15 C37 10 63 10 69 15 L85 26 L93 48 L77 54 L70 44 L70 106 C57 111 43 111 30 106 L30 44 L23 54 L7 48 L15 26 Z",
    details: ["M38 9 L62 9"],
  },
  // --- dresses ---
  {
    id: "summer-dress", label: "Summer dress", category: "dresses", colourName: "yellow",
    keywords: ["summer", "dress", "casual", "beach", "floral"],
    body: "M37 9 C42 17 58 17 63 9 L70 18 L73 42 L70 106 C56 112 44 112 30 106 L27 42 L30 18 Z",
    details: ["M28 42 L72 42"],
  },
  {
    id: "sundress", label: "Sundress", category: "dresses", colourName: "red",
    keywords: ["sundress", "dress", "strap", "beach", "summer"],
    body: "M38 8 L41 28 L59 28 L62 8 L69 16 L70 40 L75 108 C56 115 44 115 25 108 L30 40 L31 16 Z",
  },
  {
    id: "wrap-dress", label: "Wrap dress", category: "dresses", colourName: "burgundy",
    keywords: ["wrap", "dress"],
    body: "M36 10 L50 32 L64 10 L71 19 L73 44 L71 106 C56 112 44 112 29 106 L27 44 L29 19 Z",
    details: ["M50 32 L43 74"],
  },
  {
    id: "shirt-dress", label: "Shirt dress", category: "dresses", colourName: "denim",
    keywords: ["shirt dress", "shirtdress", "dress", "shirt", "office"],
    body: "M33 11 L46 8 L50 18 L54 8 L67 11 L83 22 L91 44 L76 50 L70 40 L71 110 C56 116 44 116 29 110 L30 40 L24 50 L9 44 L17 22 Z",
    details: ["M50 20 L50 108", "M32 48 L68 48"],
  },
  {
    id: "evening-gown", label: "Evening gown", category: "dresses", colourName: "navy",
    keywords: ["gown", "evening", "formal", "dress", "long dress", "party", "prom"],
    body: "M38 8 C43 15 57 15 62 8 L68 17 L70 46 L81 114 C56 121 44 121 19 114 L30 46 L32 17 Z",
  },
  {
    id: "a-line-dress", label: "A-line dress", category: "dresses", colourName: "green",
    keywords: ["a-line", "aline", "dress"],
    body: "M36 10 C42 16 58 16 64 10 L72 22 L77 48 L73 104 C56 110 44 110 27 104 L23 48 L28 22 Z",
    details: ["M27 48 L73 48"],
  },
  {
    id: "maxi-dress", label: "Maxi dress", category: "dresses", colourName: "purple",
    keywords: ["maxi", "long dress", "dress", "floor"],
    body: "M36 10 C42 16 58 16 64 10 L72 22 L75 48 L77 116 C56 122 44 122 23 116 L25 48 L28 22 Z",
  },
  {
    id: "slip-dress", label: "Slip dress", category: "dresses", colourName: "pink",
    keywords: ["slip", "satin", "silk", "dress"],
    body: "M38 8 L41 26 L59 26 L62 8 L67 15 L69 42 L71 110 C56 116 44 116 29 110 L31 42 L33 15 Z",
  },
  // --- outerwear ---
  {
    id: "denim-jacket", label: "Denim jacket", category: "outerwear", colourName: "denim",
    keywords: ["denim", "jean jacket", "jacket", "casual"],
    body: "M29 13 C36 8 64 8 71 13 L85 23 L93 45 L77 51 L71 41 L71 98 C57 103 43 103 29 98 L29 41 L23 51 L7 45 L15 23 Z",
    details: ["M50 12 L50 100", "M43 10 L50 18 L57 10"],
  },
  {
    id: "bomber-jacket", label: "Bomber jacket", category: "outerwear", colourName: "olive",
    keywords: ["bomber", "jacket", "flight"],
    body: "M29 13 C36 8 64 8 71 13 L85 24 L93 45 L77 51 L71 41 L71 95 L77 95 L77 103 L23 103 L23 95 L29 95 L29 41 L23 51 L7 45 L15 24 Z",
    details: ["M50 12 L50 94"],
  },
  {
    id: "trench-coat", label: "Trench coat", category: "outerwear", colourName: "beige",
    keywords: ["trench", "coat", "rain", "long coat"],
    body: "M31 11 C37 6 63 6 69 11 L85 21 L93 43 L77 49 L71 39 L73 116 C56 122 44 122 27 116 L29 39 L23 49 L7 43 L15 21 Z",
    details: ["M50 10 L50 114", "M31 64 C43 68 57 68 69 64"],
  },
  {
    id: "blazer", label: "Blazer", category: "outerwear", colourName: "charcoal",
    keywords: ["blazer", "suit", "jacket", "office", "formal", "work"],
    body: "M32 12 L45 9 L50 26 L55 9 L68 12 L84 23 L92 44 L77 50 L70 40 L72 106 C56 112 44 112 28 106 L30 40 L23 50 L8 44 L16 23 Z",
    details: ["M50 26 L40 74", "M50 26 L60 74"],
  },
  {
    id: "parka", label: "Parka", category: "outerwear", colourName: "navy",
    keywords: ["parka", "coat", "hood", "winter", "warm"],
    body: "M28 14 C35 8 65 8 72 14 L86 25 L94 48 L78 54 L71 44 L71 110 C57 115 43 115 29 110 L29 44 L22 54 L6 48 L14 25 Z",
    details: ["M33 13 C36 3 64 3 67 13", "M50 16 L50 108"],
  },
  {
    id: "cardigan", label: "Cardigan", category: "outerwear", colourName: "cream",
    keywords: ["cardigan", "knit", "open", "jacket"],
    body: "M31 12 C38 9 62 9 69 12 L85 24 L93 46 L77 52 L70 42 L71 110 C56 115 44 115 29 110 L30 42 L23 52 L7 46 L15 24 Z",
    details: ["M50 14 L50 108", "M46 30 L46 36", "M46 46 L46 52", "M46 62 L46 68", "M46 78 L46 84"],
  },
  {
    id: "leather-jacket", label: "Leather jacket", category: "outerwear", colourName: "black",
    keywords: ["leather", "biker", "moto", "jacket", "rock"],
    body: "M29 13 C36 8 64 8 71 13 L85 24 L93 45 L77 51 L71 41 L71 100 C57 105 43 105 29 100 L29 41 L23 51 L7 45 L15 23 Z",
    details: ["M46 12 L54 98", "M43 10 L50 18 L57 10"],
  },
  {
    id: "raincoat", label: "Raincoat", category: "outerwear", colourName: "yellow",
    keywords: ["raincoat", "rain coat", "rain", "waterproof", "coat"],
    body: "M27 12 C34 6 66 6 73 12 L87 23 L95 45 L79 51 L72 41 L73 114 C56 120 44 120 27 114 L28 41 L21 51 L5 45 L13 23 Z",
    details: ["M33 11 C36 2 64 2 67 11", "M50 14 L50 44"],
  },
];

const VIEW_W = 100;
const VIEW_H = 120;
const SCALE = 3;

/** Paint one preset silhouette, transparent around it, at export resolution. */
export function drawPreset(preset: Preset, colourHex: string): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = VIEW_W * SCALE;
  canvas.height = VIEW_H * SCALE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas_unavailable");
  ctx.scale(SCALE, SCALE);
  ctx.fillStyle = colourHex;
  ctx.fill(new Path2D(preset.body));
  if (preset.details?.length) {
    ctx.strokeStyle = "rgba(30,12,18,0.3)";
    ctx.lineWidth = 1.6;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const d of preset.details) ctx.stroke(new Path2D(d));
  }
  return canvas;
}

/** The preset as a real PNG file, so it enters the tool like any upload. */
export async function presetFile(preset: Preset, colourHex: string, colourName: string): Promise<File> {
  const blob = await new Promise<Blob | null>((resolve) => drawPreset(preset, colourHex).toBlob(resolve, "image/png"));
  if (!blob) throw new Error("preset_draw_failed");
  return new File([blob], `preset-${preset.id}-${colourName}.png`, { type: "image/png" });
}

export type PresetMatch = { presets: Preset[]; colour: { name: string; hex: string } | null };

/** Free-path keyword matching: words a visitor typed against preset keywords,
    plus an optional colour word that recolours the matched presets. */
export function matchPresets(query: string): PresetMatch {
  const q = query.toLowerCase();
  if (!q.trim()) return { presets: [], colour: null };
  let colour: PresetMatch["colour"] = null;
  for (const [name, hex] of Object.entries(PRESET_COLOURS)) {
    if (q.includes(name)) colour = { name, hex };
  }
  const presets = PRESETS.filter((p) => p.keywords.some((k) => q.includes(k)));
  return { presets, colour };
}
