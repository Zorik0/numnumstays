// Small helpers shared by the site and the admin portal. Nothing here talks to a server.
import type { Business, Photo, Stay } from "./content-types";

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

/** Photos are stored in three widths; files are named <path>-<width>.<ext>. */
export const PHOTO_WIDTHS = [480, 960, 1600] as const;

export function storageUrl(path: string) {
  return `${SUPABASE_URL}/storage/v1/object/public/nn-photos/${path}`;
}

export function photoUrl(photo: Pick<Photo, "path" | "ext">, width: (typeof PHOTO_WIDTHS)[number] = 960) {
  return storageUrl(`${photo.path}-${width}.${photo.ext}`);
}

/** `srcset` for a photo, using each stored copy's real width. */
export function photoSrcSet(photo: Pick<Photo, "path" | "ext" | "width">) {
  const seen = new Set<number>();
  const entries: string[] = [];
  for (const width of PHOTO_WIDTHS) {
    const real = Math.min(width, photo.width);
    if (seen.has(real)) continue;
    seen.add(real);
    entries.push(`${photoUrl(photo, width)} ${real}w`);
  }
  return entries.join(", ");
}

export function siteUrl() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return "http://localhost:3000";
}

export function stayPath(stay: Pick<Stay, "slug">) {
  return `/stays/${stay.slug}`;
}

/** "+91 93100 68010" → "tel:+919310068010" */
export function telHref(phone: string) {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

export function whatsappLink(business: Pick<Business, "whatsapp">, message: string) {
  const number = business.whatsapp.replace(/\D/g, "");
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

export function emailLink(business: Pick<Business, "email">) {
  const subject = encodeURIComponent("Booking enquiry");
  const body = encodeURIComponent("Hi, I want to know more about your property.");
  return `mailto:${business.email}?subject=${subject}&body=${body}`;
}

export function instagramUrl(business: Pick<Business, "instagram">) {
  return `https://www.instagram.com/${business.instagram.replace(/^@/, "")}/`;
}

export function directionsUrl(business: Pick<Business, "lat" | "lng">) {
  return `https://www.google.com/maps/dir/?api=1&destination=${business.lat},${business.lng}`;
}

export function mapEmbedUrl(business: Pick<Business, "lat" | "lng">) {
  return `https://www.google.com/maps/embed?origin=mfe&pb=!1m3!2m1!1s${business.lat},${business.lng}!6i16`;
}

export function fullAddress(business: Business) {
  return `${business.street}, ${business.locality}, ${business.region} ${business.postalCode}`;
}

const numberWords = [
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
  "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty",
];

/** A count as a word for running text, e.g. 19 → "nineteen". */
export function countWord(count: number) {
  return numberWords[count] ?? String(count);
}

export type Tokens = Partial<Record<"checkin" | "checkout" | "count" | "phone" | "stay" | "unit", string>>;

/** Replaces {checkin}, {checkout}, {count}, {phone}, {stay} and {unit} in text from the admin portal. */
export function fillTokens(text: string, tokens: Tokens) {
  return text.replace(/\{(checkin|checkout|count|phone|stay|unit)\}/g, (match, name: keyof Tokens) => tokens[name] ?? match);
}

/** "24 hours" style time from "1:00 pm", for structured data. Falls back to the text as is. */
export function to24Hour(time: string) {
  const match = time.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i);
  if (!match) return time;
  let hours = Number(match[1]) % 12;
  if (match[3]?.toLowerCase() === "pm") hours += 12;
  if (!match[3] && Number(match[1]) === 12) hours = 12;
  return `${String(hours).padStart(2, "0")}:${match[2] ?? "00"}`;
}

/** The photos for the mosaic: the chosen ones first, topped up from the start of the list to five. */
export function featuredPhotos(stay: Pick<Stay, "featured" | "photos">, count = 5) {
  const byId = new Map(stay.photos.map((photo, index) => [photo.id, { photo, index }]));
  const picks = stay.featured.map((id) => byId.get(id)).filter((pick) => pick !== undefined);
  for (const [index, photo] of stay.photos.entries()) {
    if (picks.length >= count) break;
    if (!picks.some((pick) => pick.photo.id === photo.id)) picks.push({ photo, index });
  }
  return picks.slice(0, count);
}
