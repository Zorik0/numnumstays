import type { Metadata } from "next";
import type { Business } from "./content-types";

type PageMetadataInput = {
  business: Business;
  /** Page title without the site name. Omit for the home page. */
  title?: string;
  description: string;
  path: string;
  image?: { url: string; alt: string };
};

export function pageMetadata({ business, title, description, path, image }: PageMetadataInput): Metadata {
  const homeTitle = `${business.name} | ${business.tagline.replace(/\.$/, "")}`;
  const fullTitle = title ? `${title} | ${business.name}` : homeTitle;
  const picture = image ?? {
    url: "/og/home.jpg",
    alt: `The ${business.name} logo next to photos of four of the stays`,
  };
  const images = [{ url: picture.url, width: 1200, height: 630, alt: picture.alt }];

  return {
    title: title ?? { absolute: fullTitle },
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      locale: "en_IN",
      siteName: business.name,
      title: fullTitle,
      description,
      url: path,
      images,
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images,
    },
  };
}
