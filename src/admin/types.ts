// Rows as they come from the database tables (snake_case), for the admin portal.
import type { CategoryLayout } from "@/lib/content-types";

export type CategoryRow = {
  id: string;
  slug: string;
  title: string;
  intro: string;
  layout: CategoryLayout;
  in_menu: boolean;
  position: number;
};

export type StayRow = {
  id: string;
  slug: string;
  old_slugs: string[];
  category_id: string | null;
  position: number;
  published: boolean;
  unit: string;
  name: string;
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
  airbnb_url: string;
  featured: string[];
  share_image: string;
  updated_at: string;
};

export type PhotoRow = {
  id: string;
  stay_id: string;
  position: number;
  path: string;
  ext: "webp" | "jpg";
  width: number;
  height: number;
  blur: string;
  alt: string;
};

export type EnquiryRow = {
  id: string;
  created_at: string;
  stay_id: string | null;
  stay_name: string;
  name: string;
  phone: string;
  email: string;
  check_in: string | null;
  check_out: string | null;
  guests: number | null;
  message: string;
  status: "new" | "done";
  email_sent: boolean;
};

export type AdminRow = { user_id: string; email: string; name: string; created_at: string };

export type ConfigRow = { notify_emails: string[]; email_from: string; site_url: string };

export const STAY_COLUMNS =
  "id, slug, old_slugs, category_id, position, published, unit, name, type, tagline, description, guests, bedrooms, beds, bathrooms, floor, parking, highlights, notes, airbnb_url, featured, share_image, updated_at";

export const PHOTO_COLUMNS = "id, stay_id, position, path, ext, width, height, blur, alt";

/** "Jolly House" → "jolly-house" */
export function slugify(text: string) {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}

export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
