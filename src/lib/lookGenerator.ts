import {
  flatSlot,
  guessCategory,
  hasOutfitPng,
  isLayer,
  isOuterwear,
  outfitColorOptions,
} from "./outfit";
import type { Category, Product } from "./types";

/**
 * Ready-made looks built by rules, without AI: matching colours, one style for the whole look,
 * the right parts (top and trousers or a set, shoes, optionally outerwear and one extra), the
 * shopper's gender and budget. Every look is made of real products in stock.
 */

export type LookStyle = "classic" | "casual" | "sport";
export type LookGender = "men" | "women" | "unisex" | "kids";
export type LookOccasion = "everyday" | "work" | "toy" | "date" | "sport";

export const LOOK_STYLES: { value: LookStyle; label: string }[] = [
  { value: "classic", label: "Классика" },
  { value: "casual", label: "Casual" },
  { value: "sport", label: "Спорт" },
];

export const LOOK_OCCASIONS: { value: LookOccasion; label: string; styles: LookStyle[] }[] = [
  { value: "everyday", label: "Каждый день", styles: ["casual"] },
  { value: "work", label: "Работа", styles: ["classic"] },
  { value: "toy", label: "Той", styles: ["classic"] },
  { value: "date", label: "Свидание", styles: ["classic", "casual"] },
  { value: "sport", label: "Спорт", styles: ["sport"] },
];

export const LOOK_BUDGETS: { value: number | null; label: string }[] = [
  { value: null, label: "Любой бюджет" },
  { value: 300000, label: "до 300 тыс." },
  { value: 500000, label: "до 500 тыс." },
];

/** Keys in products.specs that the admin or the Telegram bot may set; hidden from the product page. */
export const LOOK_STYLE_KEY = "look_style";
export const LOOK_GENDER_KEY = "look_gender";
export const LOOK_SEASON_KEY = "look_season";

/** Two seasons, as the shop sells: warm (spring and summer) and cold (autumn and winter). */
export type LookSeason = "spring-summer" | "autumn-winter";
export const LOOK_SEASONS: { value: LookSeason; label: string }[] = [
  { value: "spring-summer", label: "Весна–лето" },
  { value: "autumn-winter", label: "Осень–зима" },
];
const ALL_SEASONS: LookSeason[] = ["spring-summer", "autumn-winter"];
export const isLookSpecKey = (key: string) => key.startsWith("look_");

// ---------------------------------------------------------------- colours

export type ColorFamily =
  | "black"
  | "white"
  | "gray"
  | "navy"
  | "beige"
  | "brown"
  | "khaki"
  | "blue"
  | "red"
  | "green"
  | "pink"
  | "yellow"
  | "purple"
  | "gold";

export const COLOR_FAMILY_LABELS: Record<ColorFamily, string> = {
  black: "чёрный",
  white: "белый",
  gray: "серый",
  navy: "тёмно-синий",
  beige: "бежевый",
  brown: "коричневый",
  khaki: "хаки",
  blue: "синий",
  red: "красный",
  green: "зелёный",
  pink: "розовый",
  yellow: "жёлтый",
  purple: "фиолетовый",
  gold: "золотой",
};

const NEUTRAL: ColorFamily[] = ["black", "white", "gray", "navy", "beige"];
const EARTH: ColorFamily[] = ["brown", "khaki"];
const BRIGHT: ColorFamily[] = ["blue", "red", "green", "pink", "yellow", "purple", "gold"];

// Most specific words first ("to'q ko'k" before "ko'k").
const FAMILY_WORDS: [ColorFamily, string[]][] = [
  ["navy", ["to'q ko'k", "тёмно-син", "темно-син", "navy", "siyoh"]],
  [
    "gray",
    [
      "to'q kulrang",
      "och kulrang",
      "kulrang",
      "тёмно-сер",
      "темно-сер",
      "светло-сер",
      "сер",
      "gray",
      "grey",
      "grafit",
    ],
  ],
  ["khaki", ["to'q yashil", "тёмно-зел", "темно-зел", "xaki", "хаки", "khaki", "olive", "олив"]],
  [
    "beige",
    [
      "och jigarrang",
      "светло-корич",
      "camel",
      "bej",
      "беж",
      "beige",
      "qaymoq",
      "krem",
      "крем",
      "cream",
    ],
  ],
  ["brown", ["to'q jigarrang", "kofe", "jigarrang", "корич", "brown", "coffee", "shokolad"]],
  ["white", ["sutrang", "ivory", "молоч", "бел", "white", "oq"]],
  ["black", ["qora", "черн", "чёрн", "black"]],
  ["green", ["och yashil", "yashil", "зелен", "зелён", "green"]],
  ["blue", ["ko'k", "havorang", "moviy", "голуб", "син", "blue"]],
  ["red", ["qizil", "красн", "red", "bordo", "бордо", "burgundy"]],
  ["pink", ["pushti", "розов", "pink"]],
  ["yellow", ["sariq", "жёлт", "желт", "yellow"]],
  ["gold", ["oltin", "золот", "gold"]],
  ["purple", ["binafsha", "фиолет", "purple"]],
];

const normalize = (text: string) => text.toLowerCase().replace(/[‘’ʻʼ`´]/g, "'");

function familyOfPart(part: string): ColorFamily | null {
  const text = normalize(part);
  for (const [family, words] of FAMILY_WORDS) {
    if (
      words.some((word) =>
        word === "oq" ? /(^|[^a-z'])oq([^a-z']|$)/.test(text) : text.includes(word),
      )
    )
      return family;
  }
  return null;
}

/**
 * Colour families of one colour name. "oq/qora" and "Oq-yashil" give two; notes in brackets
 * ("Kulrang (boshqa ranglari ham mavjud: qora") are ignored unless the name has nothing else.
 */
export function colorFamilies(name: string): ColorFamily[] {
  const read = (text: string) => {
    const parts = text
      .replace(/[()]/g, " ")
      .split(/\/| va | и | and |,|(?<![оo])-/i)
      .map((p) => p.trim())
      .filter(Boolean);
    return [...new Set(parts.map(familyOfPart).filter((f): f is ColorFamily => Boolean(f)))];
  };
  const main = read(name.replace(/\(.*$/, ""));
  return main.length ? main : read(name);
}

const PAIR_EXCEPTIONS: Record<string, number> = {
  "black|navy": 1,
  "black|brown": 1,
  "black|khaki": 2,
  "brown|white": 2,
  "khaki|white": 2,
  "brown|gray": 1,
  "gray|khaki": 1,
  "brown|navy": 2,
  "khaki|navy": 2,
  "beige|brown": 2,
  "beige|khaki": 2,
  "brown|khaki": 2,
  "navy|red": 2,
  "navy|yellow": 2,
  "gold|navy": 2,
  "blue|navy": 1,
  "green|navy": 1,
  "navy|pink": 1,
  "navy|purple": 0,
  "beige|green": 2,
  "beige|blue": 2,
  "beige|pink": 2,
  "beige|gold": 2,
  "beige|red": 1,
  "beige|yellow": 1,
  "beige|purple": 1,
  "blue|brown": 2,
  "brown|green": 2,
  "brown|gold": 2,
  "brown|yellow": 1,
  "brown|red": 1,
  "brown|pink": 0,
  "brown|purple": 0,
  "gold|khaki": 2,
  "khaki|yellow": 1,
  "khaki|red": 1,
  "blue|khaki": 1,
  "green|khaki": 1,
  "khaki|pink": 0,
  "khaki|purple": 0,
};

/** How well two colour families go together: 2 good, 1 acceptable, 0 clash. */
const pairCache = new Map<string, number>();

export function colorPairScore(a: ColorFamily, b: ColorFamily): number {
  if (a === b) return 2;
  const cacheKey = a + "|" + b;
  let cached = pairCache.get(cacheKey);
  if (cached === undefined) pairCache.set(cacheKey, (cached = rawPairScore(a, b)));
  return cached;
}

function rawPairScore(a: ColorFamily, b: ColorFamily): number {
  const key = [a, b].sort().join("|");
  if (key in PAIR_EXCEPTIONS) return PAIR_EXCEPTIONS[key]!;
  if (NEUTRAL.includes(a) && NEUTRAL.includes(b)) return 2;
  if ((NEUTRAL.includes(a) && BRIGHT.includes(b)) || (BRIGHT.includes(a) && NEUTRAL.includes(b)))
    return 2; // black, white, grey go with any one bright colour
  if (BRIGHT.includes(a) && BRIGHT.includes(b)) return 0;
  return 1;
}

/** The colour table as the shop owner would read it: for each family, what it goes well with and what not. */
export function colorTable(): {
  family: ColorFamily;
  good: ColorFamily[];
  ok: ColorFamily[];
  bad: ColorFamily[];
}[] {
  const all = [...NEUTRAL, ...EARTH, ...BRIGHT];
  return all.map((family) => {
    const others = all.filter((other) => other !== family);
    return {
      family,
      good: others.filter((other) => colorPairScore(family, other) === 2),
      ok: others.filter((other) => colorPairScore(family, other) === 1),
      bad: others.filter((other) => colorPairScore(family, other) === 0),
    };
  });
}

// ---------------------------------------------------------------- style and gender

const STYLE_RULES: [RegExp, LookStyle[]][] = [
  [/football|real madrid|trening|training/, ["sport"]],
  [/sport|спорт/, ["sport", "casual"]],
  [/krossov|кроссов|keda|кед|sneaker/, ["casual", "sport"]],
  [/jogger|джоггер/, ["casual", "sport"]],
  [/kepka|beysbolka|кепк|ryukzak|рюкзак|sling/, ["casual", "sport"]],
  [/shapka|шапк|sharf|шарф/, ["casual", "classic", "sport"]],
  [/martin/, ["casual"]],
  [/tufli|туфл|portfel|портфел|briefcase|biznes|бизнес|klatch|клатч/, ["classic"]],
  // A coat suits the office and also an everyday look (over a sweater with boots).
  [/palto|пальто|\bcoat/, ["classic", "casual"]],
  // Classic trousers also make a neat everyday look with a sweater and boots.
  [
    /(klassik|classic|классич)[^,;]*(shim|брюк|trouser|pants)|(shim|брюк|trouser|pants)[^,;]*(klassik|classic|классич)|(klassik|classic|классич)[^,;]*(botink|ботин|boot)|(botink|ботин|boot)[^,;]*(klassik|classic|классич)/,
    ["classic", "casual"],
  ],
  [/klassik|classic|классич/, ["classic"]],
  [
    /vodolazk|водолазк|polo|поло|kardigan|кардиган|jiletka|жилет|botink|ботин|barsetk|барсетк|sumka|сумк|shopper|knit|trikotaj|sviter|свитер|qo'lqop|перчат|\bshim|брюк/,
    ["classic", "casual"],
  ],
];

const VALID_STYLES = new Set<LookStyle>(["classic", "casual", "sport"]);

/** Style read from the product name, used while the admin or the bot hasn't set one. */
export function guessStyles(product: Pick<Product, "name" | "allNames">): LookStyle[] {
  return guessStylesFromName(product.allNames || product.name);
}

/** The same guess from a plain name, for the admin form. */
export function guessStylesFromName(name: string): LookStyle[] {
  const text = normalize(name);
  for (const [pattern, styles] of STYLE_RULES) if (pattern.test(text)) return styles;
  return ["casual"];
}

/** Parses a look_style value such as "classic, casual"; unknown words are ignored. */
export function parseStyles(value: string | undefined): LookStyle[] {
  return [
    ...new Set(
      (value ?? "")
        .toLowerCase()
        .split(/[,;\s]+/)
        .filter((s): s is LookStyle => VALID_STYLES.has(s as LookStyle)),
    ),
  ];
}

/** The styles a product fits, first one being its main style. The admin's choice wins over the guess. */
export function productStyles(product: Product): LookStyle[] {
  const raw = product.specs?.[LOOK_STYLE_KEY];
  const set = parseStyles(typeof raw === "string" ? raw : undefined);
  return set.length ? set : guessStyles(product);
}

/** Things that never go into a classic (office, wedding) look, whatever else the name says. */
const NOT_CLASSIC =
  /sport|спорт|football|futbol\b|trening|training|krossov|кроссов|keda|\bкед|sneaker|jogger|джоггер|xudi|hudi|худи|hoodie|svitshot|свитшот|sweatshirt|futbolka|футболк|t-?shirt|kepka|beysbolka|кепк|ryukzak|рюкзак|backpack|sling|balaklava|балаклав|bomber|бомбер|puxovik|пухов|vetrovka|ветровк|\bflis|флис/;

/** Hats and caps: never put into a look by the site, only when the shopper adds one. */
const HEADWEAR =
  /shapka|шапк|kepka|кепк|beysbolka|бейсболк|panama|панам|bosh kiyim|beanie|\bcap\b|балаклав|balaklava/;

/** A hat or cap, which the site leaves out of the looks it builds. */
export function isHeadwear(product: Product): boolean {
  return (
    lookPart(product) === "extra" && HEADWEAR.test(normalize(product.allNames || product.name))
  );
}

/** Made only for classic looks (the admin set just «classic», or the name says «klassik»). */
function onlyClassic(product: Product): boolean {
  const styles = productStyles(product);
  return styles.length === 1 && styles[0] === "classic";
}

/** Knitwear and vests stay out of sport looks even when they count as outerwear. */
const KNIT_LAYER = /kardigan|кардиган|jiletka|жилет|trikotaj|трикотаж|to.?qilgan|vest\b/;

/**
 * Whether a product may go into a look of this style. Strict, so that a look reads as one style:
 * a classic look takes nothing sporty, an everyday look takes nothing made mainly for sport.
 * The admin's own choice of styles is taken as it is.
 */
export function fitsStyle(product: Product, style: LookStyle): boolean {
  const styles = productStyles(product);
  const raw = product.specs?.[LOOK_STYLE_KEY];
  const adminSet = parseStyles(typeof raw === "string" ? raw : undefined).length > 0;
  // A warm everyday jacket (a puffer, a fleece, a bomber) goes over a tracksuit too,
  // so a sport look isn't stuck with the one sport windbreaker in the catalogue.
  if (
    style === "sport" &&
    !adminSet &&
    lookPart(product) === "outer" &&
    styles.includes("casual") &&
    !FORMAL.test(normalize(product.allNames || product.name)) &&
    !KNIT_LAYER.test(normalize(product.allNames || product.name))
  )
    return true;
  // Classic trousers, shoes, shirts and coats go into everyday looks too (smart casual); the
  // rule in scoreLook keeps them away from hoodies, joggers and sneakers. Suits stay classic.
  if (style === "casual" && styles.includes("classic") && lookPart(product) !== "set") return true;
  if (!styles.includes(style)) return false;
  if (adminSet) return true;
  if (style === "classic") return !NOT_CLASSIC.test(normalize(product.allNames || product.name));
  if (style === "casual") return styles[0] !== "sport";
  return true;
}

function rootSlug(categoryId: string, categories: Category[]): string {
  const byId = new Map(categories.map((c) => [c.id, c]));
  let current = byId.get(categoryId);
  for (let guard = 0; current?.parentId && guard < 10; guard++)
    current = byId.get(current.parentId) ?? current;
  return current?.slug ?? "";
}

/** Who the product is for: the admin's choice, then words in the name, then its catalogue section. */
export function productGender(product: Product, categories: Category[]): LookGender {
  const set = String(product.specs?.[LOOK_GENDER_KEY] ?? "")
    .toLowerCase()
    .trim();
  if (set === "men" || set === "women" || set === "unisex" || set === "kids") return set;
  const text = normalize(product.allNames || product.name);
  if (/uniseks|unisex|унисекс/.test(text)) return "unisex";
  if (/bolalar|детск|kids|bolalar uchun/.test(text)) return "kids";
  if (/ayollar|ayol|женск|women/.test(text)) return "women";
  if (/erkak|мужск|\bmen\b/.test(text)) return "men";
  const root = rootSlug(product.categoryId, categories);
  if (root === "kids" || root.startsWith("kids-")) return "kids";
  if (root === "women" || root.startsWith("women-")) return "women";
  if (root === "men" || root.startsWith("men-")) return "men";
  return "unisex";
}

// ---------------------------------------------------------------- parts of a look

export type LookPart = "set" | "top" | "outer" | "bottom" | "shoes" | "extra";

export function lookPart(product: Product): LookPart {
  const slot = flatSlot(product);
  if (slot === "set") return "set";
  if (slot === "upper") return isOuterwear(product) ? "outer" : "top";
  if (slot === "bottom") return "bottom";
  if (slot === "shoes") return "shoes";
  return "extra";
}

const PART_ORDER: Record<LookPart, number> = {
  outer: 0,
  set: 1,
  top: 1,
  bottom: 2,
  shoes: 3,
  extra: 4,
};

/**
 * The colours of a product that a look may use. The order check (quote_outfit) accepts only a colour
 * that is listed on the product and at most 30 characters long, so longer names and notes such as
 * "Boshqa ranglarham bor" are left out. A product without colours gives one colourless choice.
 */
export function lookColorChoices(product: Product): (string | undefined)[] {
  if (!product.variants.colors.length) return [undefined];
  const colors = outfitColorOptions(product.variants.colors).filter(
    (color) => color.length <= 30 && colorFamilies(color).length > 0,
  );
  // When some colours have a picture of their own, only those go into looks: a colour that only
  // reuses another picture would show one colour in the picture and another in the list.
  const own = colors.filter((color) => ownPicture(product, color));
  return own.length ? own : colors;
}

const picturePath = (url: string | undefined) => (url ? url.split("?")[0] : "");

/** The colour has a picture that no other colour (and not the shared picture) uses. */
function ownPicture(product: Product, color: string): boolean {
  const images = product.outfit?.images ?? {};
  const mine = picturePath(images[color]);
  if (!mine) return false;
  return Object.entries(images).every(([key, url]) => key === color || picturePath(url) !== mine);
}

/** Months when a look starts with outerwear by default (October to March). */
export function defaultWithOuterwear(date = new Date()): boolean {
  const month = date.getMonth();
  return month >= 9 || month <= 2;
}

// ---------------------------------------------------------------- seasons

/** The season of a date: March to August is spring–summer, September to February autumn–winter. */
export function currentSeason(date = new Date()): LookSeason {
  const month = date.getMonth();
  return month >= 2 && month <= 7 ? "spring-summer" : "autumn-winter";
}

/** Outerwear goes into a look by default in autumn–winter. */
export function seasonWantsOuterwear(season: LookSeason): boolean {
  return season === "autumn-winter";
}

const WARM: LookSeason[] = ["spring-summer"];
const COLD: LookSeason[] = ["autumn-winter"];

// First match wins. Words in Uzbek, Russian and English, as product names use all three.
const SEASON_RULES: [RegExp, LookSeason[]][] = [
  [/kuz-qish|kuzgi-qishki|осень-зим/, COLD],
  [
    /qish|зим|winter|puxovik|пухов|mo'yna|мех|sherpa|шерп|утепл|termo|термо|flis|флис|issiq|тепл|тёпл|warm|qalin/,
    COLD,
  ],
  [
    /kuzgi-bahorgi|kuz-bahor|bahorgi|весен|vetrovka|ветровк|yengil|легк|лёгк|demi|демисезон|bomber|бомбер/,
    [...ALL_SEASONS],
  ],
  [
    /shapka|шапк|sharf|шарф|qo'lqop|перчат|botink|ботин|palto|пальто|coat|junli|wool|шерст|vodolazk|водолазк|sviter|свитер|kurtka|куртк/,
    COLD,
  ],
  [
    /yozgi|\byoz\b|летн|summer|shorti|шорт|sandal|сандал|shlepan|шлепан|futbolka|футболк|(^|[^a-z])t-?shirt|\bmayka|майк/,
    WARM,
  ],
];

/**
 * Parses a look_season value: "spring-summer", "autumn-winter" or both, comma-separated; "all" means
 * both. The single seasons (spring, summer, autumn, winter) are read as their half of the year.
 */
export function parseSeasons(value: string | undefined): LookSeason[] {
  const words = (value ?? "")
    .toLowerCase()
    .split(/[,;\s]+/)
    .filter(Boolean);
  if (words.includes("all")) return [...ALL_SEASONS];
  const found = new Set<LookSeason>();
  for (const word of words) {
    if (word === "spring-summer" || word === "spring" || word === "summer")
      found.add("spring-summer");
    if (word === "autumn-winter" || word === "autumn" || word === "winter")
      found.add("autumn-winter");
  }
  return ALL_SEASONS.filter((s) => found.has(s));
}

/** Seasons read from a product name, used while the admin or the bot hasn't set them. */
export function guessSeasonsFromName(name: string): LookSeason[] {
  const text = normalize(name);
  for (const [pattern, seasons] of SEASON_RULES) if (pattern.test(text)) return seasons;
  return [...ALL_SEASONS];
}

/** The seasons a product is worn in. The admin's choice wins over the guess. */
export function productSeasons(product: Product): LookSeason[] {
  const raw = product.specs?.[LOOK_SEASON_KEY];
  const set = parseSeasons(typeof raw === "string" ? raw : undefined);
  return set.length ? set : guessSeasonsFromName(product.allNames || product.name);
}

export function fitsSeason(product: Product, season: LookSeason | undefined): boolean {
  return !season || productSeasons(product).includes(season);
}

// ---------------------------------------------------------------- generator

export interface LookItem {
  product: Product;
  color?: string;
  /** The part this item plays in the look, when it differs from its own (a cardigan worn as outerwear). */
  part?: LookPart;
}

/** The part an item plays in its look. */
export function itemPart(item: LookItem): LookPart {
  return item.part ?? lookPart(item.product);
}

/** A top that is worn as the outer layer (cardigan, zip hoodie) rather than real outerwear. */
function isTopLayer(product: Product): boolean {
  return lookPart(product) === "top" && isLayer(product);
}

export interface GeneratedLook {
  key: string;
  items: LookItem[];
  total: number;
  style: LookStyle;
  score: number;
}

export interface LookRequest {
  products: Product[];
  categories: Category[];
  gender: "men" | "women";
  occasion: LookOccasion;
  budget: number | null;
  withOuterwear: boolean;
  /** Only products worn in this season go into the looks. */
  season?: LookSeason;
  /** Items the shopper already picked; every look keeps them. */
  anchors?: { productId: string; color?: string }[];
  limit?: number;
  /** Add a look for every fitting product the first looks left out (default true). */
  coverAll?: boolean;
  /** Styles to build in place of the occasion's own (used when picked items need another style). */
  styles?: LookStyle[];
}

export interface LookResult {
  looks: GeneratedLook[];
  /** Outerwear was asked for but no look with it fits; looks are shown without it. */
  droppedOuterwear: boolean;
  /** Parts the catalogue has nothing for (for this gender and occasion). */
  missing: LookPart[];
  /** When the budget leaves nothing: the price of the cheapest look without a budget. */
  cheapest?: number;
}

interface Variant {
  id: number;
  product: Product;
  color?: string;
  families: ColorFamily[];
  png: number;
  styles: LookStyle[];
  anchored: boolean;
  part: LookPart;
  /** Read once from the name, since looks are scored many thousands of times. */
  formal: boolean;
  sporty: boolean;
  sportLeaning: boolean;
}

interface Partial {
  variants: Variant[];
  total: number;
  score: number;
}

// 1 = a cut-out made for this very colour (or the product has no colours), 0.5 = only the shared cut-out.
function pngScore(product: Product, color?: string): number {
  const images = product.outfit?.images ?? {};
  if (color ? images[color] : images[""]) return 1;
  return hasOutfitPng(product, color) ? 0.5 : 0;
}

function makeVariant(
  id: number,
  product: Product,
  color: string | undefined,
  styles: LookStyle[],
  anchored: boolean,
  part: LookPart = lookPart(product),
): Variant {
  const text = normalize(product.allNames || product.name);
  const sporty = SPORT_WEAR.test(text) || styles[0] === "sport";
  const sportLeaning = SPORT_LEANING.test(text);
  return {
    // "Klassik" in a sneaker's name ("classic sneakers") doesn't make it formal.
    formal: (FORMAL.test(text) || onlyClassic(product)) && !sporty && !sportLeaning,
    sporty,
    sportLeaning,
    id,
    product,
    color,
    families: color ? colorFamilies(color) : [],
    png: pngScore(product, color),
    styles,
    anchored,
    part,
  };
}

const FORMAL = /palto|пальто|coat|tufli|туфл|klassik|classic|классич|charm|junli|wool/;
/** Made for sport: kept out of the front of everyday and date looks where there is a choice. */
const SPORT_WEAR =
  /sport|спорт|jogger|джоггер|trening|training|futbol|football|xudi|hudi|худи|hoodie|svitshot|свитшот|sweatshirt|\bflis|флис/;
/** Fine for every day, but a look made only of these reads as sport. */
const SPORT_LEANING =
  /krossov|кроссов|keda|\bкед|sneaker|ryukzak|рюкзак|backpack|kepka|beysbolka|кепк/;

function pairScore(a: Variant, b: Variant): number {
  if (!a.families.length || !b.families.length) return 1; // unknown colour: neither good nor bad
  let worst = 2;
  for (const fa of a.families)
    for (const fb of b.families) worst = Math.min(worst, colorPairScore(fa, fb));
  return worst;
}

function scoreLook(variants: Variant[], style: LookStyle, occasion: LookOccasion): number | null {
  let sum = 0,
    pairs = 0;
  for (let i = 0; i < variants.length; i++) {
    for (let j = i + 1; j < variants.length; j++) {
      const s = pairScore(variants[i]!, variants[j]!);
      if (s === 0) return null;
      sum += s;
      pairs++;
    }
  }
  const brights = new Set(variants.flatMap((v) => v.families.filter((f) => BRIGHT.includes(f))));
  if (brights.size > 1) return null;
  const colours = new Set(
    variants.flatMap((v) =>
      v.families.filter((f) => f !== "black" && f !== "white" && f !== "gray"),
    ),
  );
  if (colours.size > 3) return null;
  const n = variants.length;
  const share = (test: (v: Variant) => boolean) => variants.filter(test).length / n;
  let score =
    (pairs ? sum / pairs : 1.5) +
    0.1 * share((v) => v.families.length > 0) +
    (0.3 * variants.reduce((sum, v) => sum + v.png, 0)) / n +
    0.3 * share((v) => v.styles[0] === style);
  score -= 0.15 * Math.max(0, colours.size - 2);
  if (occasion === "sport") score += 0.4 * share((v) => v.sporty);
  else {
    score -= 0.6 * share((v) => v.sporty);
    score -= 0.25 * share((v) => v.sportLeaning);
  }
  // Classic trousers or a coat never go with a hoodie, joggers, sneakers or a backpack:
  // that reads as two styles at once.
  if (variants.some((v) => v.formal) && variants.some((v) => v.sportLeaning || v.sporty))
    return null;
  if (occasion === "toy") score += 0.5 * share((v) => v.formal);
  if (occasion === "date") score += 0.3 * share((v) => v.styles.includes("classic"));
  return Math.round(score * 1000) / 1000;
}

/** How many base looks (with shoes) go on to get outerwear and an accessory. */
const MAX_PARTIALS = 90;

const lookKey = (variants: Variant[]) =>
  variants
    .map((v) => v.product.id)
    .sort()
    .join("+");

function topBy<T>(
  items: T[],
  count: number,
  score: (item: T) => number,
  tieBreak: (item: T) => number = () => 0,
): T[] {
  return [...items]
    .sort((a, b) => score(b) - score(a) || tieBreak(a) - tieBreak(b))
    .slice(0, count);
}

function build(
  request: LookRequest,
  budget: number | null,
  withOuterwear: boolean,
): { looks: GeneratedLook[]; missing: LookPart[] } {
  const { products, categories, gender, occasion } = request;
  const anchors = request.anchors ?? [];
  const anchorIds = new Set(anchors.map((a) => a.productId));
  let nextId = 0;

  const anchorProducts = anchors.flatMap((a) => {
    const product = products.find((p) => p.id === a.productId);
    return product ? [{ product, color: a.color }] : [];
  });

  // Style of the look: the occasion's styles, preferring those every anchored item also fits.
  // What the shopper picked stays in the look; the rest always follows the occasion's style.
  const occasionStyles = request.styles ??
    LOOK_OCCASIONS.find((o) => o.value === occasion)?.styles ?? ["casual"];
  const shared = occasionStyles.filter((s) =>
    anchorProducts.every(({ product }) => fitsStyle(product, s)),
  );
  const targetStyles = shared.length ? shared : occasionStyles;

  const variantsOf = (
    product: Product,
    styles: LookStyle[],
    anchored: boolean,
    fixedColor?: string,
    part: LookPart = lookPart(product),
  ): Variant[] => {
    let colors = anchored && fixedColor !== undefined ? [fixedColor] : lookColorChoices(product);
    if (anchored && !colors.length) colors = [product.variants.colors[0]];
    return colors.map((color) => makeVariant(nextId++, product, color, styles, anchored, part));
  };

  // Anchored parts: what the shopper picked fills its part.
  const anchored: Record<LookPart, Variant[][]> = {
    set: [],
    top: [],
    outer: [],
    bottom: [],
    shoes: [],
    extra: [],
  };
  for (const { product, color } of anchorProducts) {
    let part = lookPart(product);
    if (part === "top" && (anchored.top.length || anchored.set.length)) {
      // A second top is worn as the outer layer. If the first one opens (a cardigan) and the
      // new one does not (a sweater), the cardigan goes over the sweater.
      const first = anchored.top[0]?.[0];
      if (
        first &&
        first.part === "top" &&
        isLayer(first.product) &&
        !isLayer(product) &&
        !anchored.outer.length
      ) {
        anchored.outer.push(
          anchored.top.shift()!.map((v) => ({ ...v, part: "outer" as LookPart })),
        );
      } else part = "outer";
    }
    anchored[part].push(variantsOf(product, productStyles(product), true, color, part));
  }

  const eligible = products.filter((p) => {
    if (anchorIds.has(p.id) || !p.isActive || !p.outfit?.enabled || p.stock <= 0) return false;
    if (!fitsSeason(p, request.season)) return false;
    const g = productGender(p, categories);
    return g === "unisex" || g === gender;
  });

  const looks = new Map<string, GeneratedLook>();
  const missing = new Set<LookPart>();
  // How often a product was kept so far: among equally good options the less used one wins,
  // so every product gets its turn instead of the first in the list every time.
  const uses = new Map<string, number>();
  const markUsed = (vs: Variant[]) => {
    for (const v of vs) uses.set(v.product.id, (uses.get(v.product.id) ?? 0) + 1);
  };
  const lastUses = (p: Partial) => uses.get(p.variants[p.variants.length - 1]!.product.id) ?? 0;
  const firstUses = (p: Partial) => uses.get(p.variants[0]!.product.id) ?? 0;

  for (const style of targetStyles) {
    const pool: Record<LookPart, Variant[]> = {
      set: [],
      top: [],
      outer: [],
      bottom: [],
      shoes: [],
      extra: [],
    };
    for (const product of eligible) {
      const styles = productStyles(product);
      if (!fitsStyle(product, style)) continue;
      pool[lookPart(product)].push(...variantsOf(product, styles, false));
      // A cardigan or zip hoodie can also be the outer layer over a sweater or shirt.
      if (isTopLayer(product))
        pool.outer.push(...variantsOf(product, styles, false, undefined, "outer"));
    }
    const partVariants = (part: LookPart): Variant[] =>
      anchored[part].length ? anchored[part][0]! : pool[part];

    // Base: a set, or a top with trousers.
    const bases: Variant[][] = [];
    const setAnchored = anchored.set.length > 0;
    const topOrBottomAnchored = anchored.top.length > 0 || anchored.bottom.length > 0;
    if (!topOrBottomAnchored) for (const s of partVariants("set")) bases.push([s]);
    if (!setAnchored) {
      for (const t of partVariants("top"))
        for (const b of partVariants("bottom")) if (pairScore(t, b) > 0) bases.push([t, b]);
    }
    const shoes = partVariants("shoes");
    const wantOuter = withOuterwear || anchored.outer.length > 0;
    const outers = wantOuter ? partVariants("outer") : [];
    if (!bases.length) {
      if (!partVariants("set").length && !partVariants("bottom").length) missing.add("bottom");
      else if (!partVariants("set").length && !partVariants("top").length) missing.add("top");
      else missing.add("set");
    }
    if (!shoes.length) missing.add("shoes");
    if (wantOuter && !outers.length) missing.add("outer");
    if (!bases.length || !shoes.length || (wantOuter && !outers.length)) continue;
    // The site never adds a hat by itself; one the shopper picked stays.
    const extras = partVariants("extra").filter((v) => v.anchored || !isHeadwear(v.product));
    const extraAnchored = anchored.extra.length > 0;

    const within = (total: number) => budget === null || total <= budget;
    const priceOf = (vs: Variant[]) => vs.reduce((sum, v) => sum + v.product.price, 0);

    // Base + shoes, the three best shoes for each base.
    let partials: Partial[] = [];
    for (const base of bases) {
      const options: Partial[] = [];
      for (const shoe of shoes) {
        const vs = [...base, shoe];
        const total = priceOf(vs);
        if (!within(total)) continue;
        const score = scoreLook(vs, style, occasion);
        if (score !== null) options.push({ variants: vs, total, score });
      }
      const kept = topBy(options, 3, (p) => p.score, lastUses);
      for (const k of kept) markUsed([k.variants[k.variants.length - 1]!]);
      partials.push(...kept);
    }

    // Only the best bases go on (scoring every coat over every base is the slow part); each top,
    // trousers and pair of shoes keeps at least its own best base, so nothing drops out here.
    if (partials.length > MAX_PARTIALS) {
      const keep = new Set<Partial>();
      const bestOf = new Map<string, Partial>();
      for (const p of partials)
        for (const v of p.variants) {
          const b = bestOf.get(v.product.id);
          if (!b || b.score < p.score) bestOf.set(v.product.id, p);
        }
      for (const p of bestOf.values()) keep.add(p);
      for (const p of topBy(partials, MAX_PARTIALS, (x) => x.score)) {
        if (keep.size >= MAX_PARTIALS) break;
        keep.add(p);
      }
      partials = [...keep];
    }

    // Outerwear: the two best for each.
    if (outers.length) {
      const next: Partial[] = [];
      for (const partial of partials) {
        const options: Partial[] = [];
        for (const outer of outers) {
          if (partial.variants.some((v) => v.product.id === outer.product.id)) continue;
          // A cardigan or zip hoodie goes only over a top that is not a layer itself, never over a set.
          if (isTopLayer(outer.product) && !outer.anchored) {
            const under = partial.variants.find((v) => v.part === "top" || v.part === "set");
            if (!under || under.part === "set" || isLayer(under.product)) continue;
          }
          const vs = [outer, ...partial.variants];
          const total = partial.total + outer.product.price;
          if (!within(total)) continue;
          const score = scoreLook(vs, style, occasion);
          if (score !== null) options.push({ variants: vs, total, score });
        }
        // The two best coats and jackets, and the two best cardigans or zip hoodies, so those show up too.
        const soft = (p: Partial) =>
          p.variants[0]!.part === "outer" && isTopLayer(p.variants[0]!.product);
        const kept = [
          ...topBy(
            options.filter((o) => !soft(o)),
            2,
            (p) => p.score,
            firstUses,
          ),
          ...topBy(options.filter(soft), 2, (p) => p.score, firstUses),
        ];
        for (const k of kept) markUsed([k.variants[0]!]);
        next.push(...kept);
      }
      partials = next;
    }

    // Extras: every anchored extra, or the best one that fits (a look without one is fine too).
    for (const partial of partials) {
      let result = partial;
      if (extraAnchored) {
        const vs = [...partial.variants, ...anchored.extra.map((options) => options[0]!)];
        const total = priceOf(vs);
        const score = scoreLook(vs, style, occasion);
        if (score === null || !within(total)) continue;
        result = { variants: vs, total, score };
      } else if (extras.length) {
        let best: Partial | null = null;
        for (const extra of extras) {
          const vs = [...partial.variants, extra];
          const total = partial.total + extra.product.price;
          if (!within(total)) continue;
          const score = scoreLook(vs, style, occasion);
          if (score === null || score < partial.score - 0.05) continue;
          const u = uses.get(extra.product.id) ?? 0;
          const bestU = best
            ? (uses.get(best.variants[best.variants.length - 1]!.product.id) ?? 0)
            : 0;
          // Equally good extras (within a hair) take turns, the less used first.
          if (!best || score > best.score + 0.02 || (score > best.score - 0.02 && u < bestU))
            best = { variants: vs, total, score };
        }
        if (best) {
          result = best;
          markUsed([best.variants[best.variants.length - 1]!]);
        }
      }
      const key = lookKey(result.variants);
      const existing = looks.get(key);
      if (!existing || existing.score < result.score) {
        const items = [...result.variants]
          .sort((a, b) => PART_ORDER[a.part] - PART_ORDER[b.part])
          .map((v) =>
            v.part === lookPart(v.product)
              ? { product: v.product, color: v.color }
              : { product: v.product, color: v.color, part: v.part },
          );
        looks.set(key, { key, items, total: result.total, style, score: result.score });
      }
    }
  }
  return { looks: [...looks.values()], missing: looks.size ? [] : [...missing] };
}

/**
 * Picks varied looks: a product already shown in an earlier look pulls the next look down, so the
 * first looks a shopper sees bring as many different products as they can.
 */
/**
 * The label shown on a look, from what is actually in it: a casual look with classic trousers
 * and a coat reads «Smart casual», one with hoodies and sneakers reads «Sport casual».
 */
export function lookStyleLabel(look: Pick<GeneratedLook, "items" | "style">): string {
  if (look.style === "sport") return "Спорт";
  let formal = 0,
    sporty = 0;
  for (const item of look.items) {
    const text = normalize(item.product.allNames || item.product.name);
    const isSporty = SPORT_WEAR.test(text) || productStyles(item.product)[0] === "sport";
    const leaning = SPORT_LEANING.test(text);
    if (isSporty) sporty += 1;
    else if (leaning) sporty += 0.5;
    else if (FORMAL.test(text) || onlyClassic(item.product)) formal += 1;
  }
  if (look.style === "classic") return formal >= 3 ? "Классика" : "Смарт-классика";
  if (formal >= 3) return "Смарт-кэжуал";
  if (sporty >= 2) return "Спорт-кэжуал";
  if (formal >= 1) return "Смарт-кэжуал";
  return "Кэжуал";
}

const OUTER_REUSE_PENALTY = 0.9;

function diverse(
  looks: GeneratedLook[],
  limit: number,
  reusePenalty = 0.45,
  newBonus = 0,
): GeneratedLook[] {
  const remaining = [...looks].sort((a, b) => b.score - a.score || a.key.localeCompare(b.key));
  const used = new Map<string, number>();
  const picked: GeneratedLook[] = [];
  while (picked.length < limit && remaining.length) {
    let bestIndex = 0,
      bestValue = -Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const look = remaining[i]!;
      // The jacket or coat is the piece a shopper notices first, so the same one again
      // counts far more than the same trousers again.
      const penalty = look.items.reduce(
        (sum, item) =>
          sum +
          (used.get(item.product.id) ?? 0) *
            (lookPart(item.product) === "outer" ? OUTER_REUSE_PENALTY : reusePenalty),
        0,
      );
      const fresh = look.items.filter((item) => !used.has(item.product.id)).length;
      const value = look.score - penalty + (picked.length ? fresh * newBonus : 0);
      if (value > bestValue) {
        bestValue = value;
        bestIndex = i;
      }
    }
    const [look] = remaining.splice(bestIndex, 1);
    picked.push(look!);
    for (const item of look!.items) used.set(item.product.id, (used.get(item.product.id) ?? 0) + 1);
  }
  return picked;
}

export function generateLooks(request: LookRequest): LookResult {
  const limit = request.limit ?? 24;
  let { looks, missing } = build(request, request.budget, request.withOuterwear);
  // Picked items that make no look in the occasion's style (classic trousers on «Каждый день»
  // with only sneakers to go with them) get looks in their own style instead of none.
  if (!looks.length && request.anchors?.length) {
    const own = [
      ...new Set(
        request.anchors.flatMap((a) => {
          const p = request.products.find((x) => x.id === a.productId);
          return p ? productStyles(p) : [];
        }),
      ),
    ];
    const retry = build({ ...request, styles: own }, request.budget, request.withOuterwear);
    if (retry.looks.length) ({ looks, missing } = retry);
  }
  let droppedOuterwear = false;
  if (!looks.length && request.withOuterwear) {
    const without = build(request, request.budget, false);
    if (without.looks.length) {
      looks = without.looks;
      missing = [];
      droppedOuterwear = true;
    }
  }
  let cheapest: number | undefined;
  if (!looks.length && request.budget !== null) {
    const any = build(request, null, request.withOuterwear);
    if (any.looks.length) {
      cheapest = Math.min(...any.looks.map((l) => l.total));
      missing = [];
    }
  }
  let picked = diverse(looks, limit);
  // Every product that fits the request gets at least one look: a product the first pass left
  // out gets a look built around it, so nothing sits unused in the catalogue.
  if (looks.length && !request.anchors?.length && request.coverAll !== false) {
    const withOuter = request.withOuterwear && !droppedOuterwear;
    const inLooks = new Set(picked.flatMap((l) => l.items.map((i) => i.product.id)));
    const extra: GeneratedLook[] = [];
    for (const product of coverable(request, withOuter)) {
      if (inLooks.has(product.id)) continue;
      // Most products already stand in some look the first pass built; take the best of those
      // and build a new one only when there is none (building is the slow part).
      const built = looks.filter((l) => l.items.some((i) => i.product.id === product.id));
      if (built.length) {
        const best = diverse(built, 1)[0]!;
        extra.push(best);
        for (const item of best.items) inLooks.add(item.product.id);
        continue;
      }
      // Around it go the products of the looks already picked: quick to build, and the new
      // look matches the others.
      const around = build(
        {
          ...request,
          products: request.products.filter((p) => p.id === product.id || inLooks.has(p.id)),
          anchors: [{ productId: product.id }],
        },
        request.budget,
        withOuter,
      ).looks;
      const best = diverse(around, 1)[0];
      if (!best) continue;
      extra.push(best);
      for (const item of best.items) inLooks.add(item.product.id);
    }
    // Mix the looks built around left-out products in with the rest, so new products show up
    // in the first looks and in «Другой лук», not only at the end of the list.
    if (extra.length) picked = diverse([...picked, ...extra], picked.length + extra.length, 0.1, 1);
  }
  return { looks: picked, droppedOuterwear, missing, cheapest };
}

/** Products that may stand in a look for this request: right gender, season, stock and style. */
function coverable(request: LookRequest, withOuterwear: boolean): Product[] {
  const styles = LOOK_OCCASIONS.find((o) => o.value === request.occasion)?.styles ?? ["casual"];
  return request.products.filter((p) => {
    if (!p.isActive || !p.outfit?.enabled || p.stock <= 0) return false;
    if (!fitsSeason(p, request.season)) return false;
    if (!withOuterwear && lookPart(p) === "outer") return false;
    if (isHeadwear(p)) return false;
    if (request.budget !== null && p.price > request.budget) return false;
    const g = productGender(p, request.categories);
    if (g !== "unisex" && g !== request.gender) return false;
    return styles.some((s) => fitsStyle(p, s));
  });
}

// ---------------------------------------------------------------- editing a look

/** Parts a shopper may take out of a look; the rest keep the look complete. */
export const REMOVABLE_PARTS: LookPart[] = ["outer", "extra"];
/** Parts a shopper may add to a look that has none. */
export const ADDABLE_PARTS: LookPart[] = ["outer", "extra"];

export interface SwapOption {
  product: Product;
  color?: string;
  /** The part the option plays in the look (a cardigan offered as outerwear). */
  part?: LookPart;
  /** The look's total with this option in place. */
  total: number;
  score: number;
}

export interface SwapRequest {
  products: Product[];
  categories: Category[];
  gender: "men" | "women";
  occasion: LookOccasion;
  budget: number | null;
  season?: LookSeason;
  look: GeneratedLook;
  /** The item to replace, or null to add a new item of `part`. */
  index: number | null;
  part?: LookPart;
  limit?: number;
}

/**
 * Products that can take the place of one item of a look (or be added as a new part): same part,
 * for this gender, in stock, and matching the colours of the rest of the look by the same rules
 * the generator uses. Each product comes once, in its best colour; the best matches come first.
 */
export function swapOptions(request: SwapRequest): SwapOption[] {
  const { products, categories, gender, occasion, budget, look, index } = request;
  const current = index === null ? undefined : look.items[index];
  const part = current ? itemPart(current) : request.part;
  if (!part) return [];
  const others = look.items.filter((_, i) => i !== index);
  const inLook = new Set(look.items.map((item) => item.product.id));
  let id = 0;
  const otherVariants = others.map((item) =>
    makeVariant(id++, item.product, item.color, productStyles(item.product), true, itemPart(item)),
  );
  // A cardigan or zip hoodie as outerwear needs a plain top under it, and a plain top is the
  // only kind that goes under one.
  const innerTop = others.find((item) => itemPart(item) === "top" || itemPart(item) === "set");
  const outerItem = others.find((item) => itemPart(item) === "outer");
  const fits = (p: Product): boolean => {
    if (part === "outer") {
      if (lookPart(p) === "outer") return true;
      return (
        isTopLayer(p) && !!innerTop && itemPart(innerTop) === "top" && !isLayer(innerTop.product)
      );
    }
    if (lookPart(p) !== part) return false;
    if (outerItem && isTopLayer(outerItem.product)) {
      if (part === "set") return false;
      if (part === "top" && isLayer(p)) return false;
    }
    return true;
  };
  const baseTotal = others.reduce((sum, item) => sum + item.product.price, 0);
  const candidates = products.filter((p) => {
    if (inLook.has(p.id) || !p.isActive || !p.outfit?.enabled || p.stock <= 0) return false;
    if (!fits(p)) return false;
    if (!fitsSeason(p, request.season)) return false;
    const g = productGender(p, categories);
    return g === "unisex" || g === gender;
  });

  // Only items of the look's own style, so a swap never brings sport into an office look.
  const collect = (): SwapOption[] => {
    const best = new Map<string, SwapOption>();
    for (const product of candidates) {
      const styles = productStyles(product);
      if (!fitsStyle(product, look.style)) continue;
      const total = baseTotal + product.price;
      if (budget !== null && total > budget) continue;
      for (const color of lookColorChoices(product)) {
        const variant = makeVariant(id++, product, color, styles, false, part);
        const score = scoreLook([...otherVariants, variant], look.style, occasion);
        if (score === null) continue;
        const existing = best.get(product.id);
        if (!existing || existing.score < score)
          best.set(
            product.id,
            part === lookPart(product)
              ? { product, color, total, score }
              : { product, color, total, score, part },
          );
      }
    }
    return [...best.values()].sort(
      (a, b) => b.score - a.score || a.product.price - b.product.price,
    );
  };

  return collect().slice(0, request.limit ?? 12);
}

function withItems(look: GeneratedLook, items: LookItem[], score = look.score): GeneratedLook {
  const sorted = [...items].sort((a, b) => PART_ORDER[itemPart(a)] - PART_ORDER[itemPart(b)]);
  return {
    key: sorted
      .map((item) => item.product.id)
      .sort()
      .join("+"),
    items: sorted,
    total: sorted.reduce((sum, item) => sum + item.product.price, 0),
    style: look.style,
    score,
  };
}

/** The look with one item replaced (index) or a new item added (index null). */
export function replaceLookItem(
  look: GeneratedLook,
  index: number | null,
  option: { product: Product; color?: string; part?: LookPart },
): GeneratedLook {
  const part =
    index === null ? (option.part ?? lookPart(option.product)) : itemPart(look.items[index]!);
  const item: LookItem =
    part === lookPart(option.product)
      ? { product: option.product, color: option.color }
      : { product: option.product, color: option.color, part };
  const items =
    index === null ? [...look.items, item] : look.items.map((it, i) => (i === index ? item : it));
  return withItems(look, items);
}

/** The look without one of its removable items (outerwear or an accessory). */
export function removeLookItem(look: GeneratedLook, index: number): GeneratedLook {
  const item = look.items[index];
  if (!item || !REMOVABLE_PARTS.includes(itemPart(item))) return look;
  return withItems(
    look,
    look.items.filter((_, i) => i !== index),
  );
}

/** A colour name fit to show: an unmatched bracket left over from a list ("qizil)") is dropped. */
export function displayColor(name: string): string {
  const open = (name.match(/\(/g) ?? []).length,
    close = (name.match(/\)/g) ?? []).length;
  if (open > close) return name.replace(/\s*\(.*$/, "").trim() || name;
  if (close > open) return name.replace(/\)/g, "").trim();
  return name.trim();
}
