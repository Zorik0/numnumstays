// The shape of everything the admin portal can edit. The public site reads it
// in one request (nn_public_content), and the admin writes the same fields.

export type Photo = {
  id: string;
  /** Storage path without the size suffix, e.g. "stays/<stay id>/<photo id>". */
  path: string;
  ext: "webp" | "jpg";
  /** Size of the largest stored copy (at most 1600 wide). */
  width: number;
  height: number;
  /** A tiny blurred data URL shown while the photo loads. */
  blur: string;
  alt: string;
};

export type CategoryLayout = "large" | "mixed" | "grid";

export type Category = {
  id: string;
  slug: string;
  title: string;
  intro: string;
  /** large: two big cards a row. mixed: two big, then three a row. grid: three a row. */
  layout: CategoryLayout;
  /** Show a link to this category in the header menu. */
  inMenu: boolean;
};

export type Stay = {
  id: string;
  slug: string;
  oldSlugs: string[];
  categoryId: string | null;
  /** The number on the door plate, e.g. "2001". */
  unit: string;
  name: string;
  /** Short type label shown on tags, e.g. "3 BHK". */
  type: string;
  tagline: string;
  description: string;
  guests: number;
  bedrooms: string;
  beds: string;
  bathrooms: string;
  floor: string;
  parking: string;
  highlights: string[];
  notes: string[];
  airbnbUrl: string;
  /** Photo ids for the mosaic at the top of the stay page, biggest first. */
  featured: string[];
  /** Storage path of the 1200 × 630 picture shown when the page is shared. */
  shareImage: string;
  updatedAt: string;
  photos: Photo[];
};

export type Business = {
  name: string;
  tagline: string;
  description: string;
  area: string;
  phones: string[];
  whatsapp: string;
  bookingMessage: string;
  email: string;
  instagram: string;
  street: string;
  locality: string;
  region: string;
  postalCode: string;
  lat: number;
  lng: number;
  checkIn: string;
  checkOut: string;
};

export type KnowIcon = "clock" | "footprints" | "car" | "zap" | "luggage" | "id-card" | "wifi" | "info";

export type TitledText = { title: string; body: string };

export type HomeText = {
  heroText: string;
  staysTitle: string;
  staysIntro: string;
  knowTitle: string;
  knowIntro: string;
  know: Array<TitledText & { icon: KnowIcon }>;
  bookTitle: string;
  bookIntro: string;
  steps: TitledText[];
  contactTitle: string;
  contactText: string;
};

export type StaysPageText = { title: string; intro: string; description: string };

export type StayPageText = { bookingText: string; whereText: string; bookingMessage: string };

export type AboutText = {
  title: string;
  lead: string;
  paragraphs: string[];
  /** Up to three stays whose cover photo appears beside the text. */
  photos: Array<{ stay: string; alt: string }>;
  tableTitle: string;
  description: string;
};

export type TermsText = {
  title: string;
  intro: string;
  items: string[];
  checkinTitle: string;
  checkinText: string;
  questionsTitle: string;
  questionsText: string;
  description: string;
};

export type Settings = {
  business: Business;
  home: HomeText;
  stays_page: StaysPageText;
  stay_page: StayPageText;
  about: AboutText;
  terms: TermsText;
};

export type SettingsKey = keyof Settings;

export type Content = {
  settings: Settings;
  categories: Category[];
  /** Published stays only, in category order and then stay order. */
  stays: Stay[];
};

/** Blank values, so a missing field never breaks a page. The real text lives in the database. */
export const emptySettings: Settings = {
  business: {
    name: "NumNum Stays",
    tagline: "",
    description: "",
    area: "",
    phones: [],
    whatsapp: "",
    bookingMessage: "",
    email: "",
    instagram: "",
    street: "",
    locality: "",
    region: "",
    postalCode: "",
    lat: 28.516348,
    lng: 77.205869,
    checkIn: "",
    checkOut: "",
  },
  home: {
    heroText: "",
    staysTitle: "",
    staysIntro: "",
    knowTitle: "",
    knowIntro: "",
    know: [],
    bookTitle: "",
    bookIntro: "",
    steps: [],
    contactTitle: "",
    contactText: "",
  },
  stays_page: { title: "", intro: "", description: "" },
  stay_page: { bookingText: "", whereText: "", bookingMessage: "" },
  about: { title: "", lead: "", paragraphs: [], photos: [], tableTitle: "", description: "" },
  terms: {
    title: "",
    intro: "",
    items: [],
    checkinTitle: "",
    checkinText: "",
    questionsTitle: "",
    questionsText: "",
    description: "",
  },
};

/** Fills any missing settings fields with blanks. */
export function withDefaults(settings: Partial<Record<SettingsKey, unknown>> | null | undefined): Settings {
  const merged = { ...emptySettings } as Record<SettingsKey, unknown>;
  for (const key of Object.keys(emptySettings) as SettingsKey[]) {
    const value = settings?.[key];
    if (value && typeof value === "object") merged[key] = { ...emptySettings[key], ...value };
  }
  return merged as Settings;
}
