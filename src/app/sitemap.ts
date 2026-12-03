import type { MetadataRoute } from "next";
import { getContent } from "@/lib/content";
import { photoUrl, siteUrl, stayPath } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const content = await getContent();
  const url = siteUrl();
  const latest = content.stays.reduce((max, stay) => (stay.updatedAt > max ? stay.updatedAt : max), "");
  const lastModified = latest ? new Date(latest) : new Date();

  return [
    { url, lastModified, changeFrequency: "monthly", priority: 1 },
    { url: `${url}/stays`, lastModified, changeFrequency: "monthly", priority: 0.9 },
    ...content.stays.map((stay) => ({
      url: `${url}${stayPath(stay)}`,
      lastModified: new Date(stay.updatedAt),
      changeFrequency: "monthly" as const,
      priority: 0.8,
      images: stay.photos[0] ? [photoUrl(stay.photos[0], 1600)] : undefined,
    })),
    { url: `${url}/about`, lastModified, changeFrequency: "yearly", priority: 0.5 },
    { url: `${url}/terms`, lastModified, changeFrequency: "yearly", priority: 0.3 },
  ];
}
