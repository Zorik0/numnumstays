import type { Photo } from "@/lib/content-types";
import { cn } from "@/lib/cn";
import { photoSrcSet, photoUrl } from "@/lib/site";

type StayImageProps = {
  photo: Photo;
  alt: string;
  /** The rendered width at each breakpoint, so the browser picks the right file. */
  sizes: string;
  /** Load straight away instead of when it scrolls near. Use for the first photo on screen. */
  eager?: boolean;
  priority?: boolean;
  /** "contain" shows the whole photo, for the lightbox. */
  fit?: "cover" | "contain";
  className?: string;
  draggable?: boolean;
};

/**
 * A photo from Supabase Storage, sized to fill its (positioned) parent.
 * Photos are stored ready-made in three widths, so this is a plain <img> with a
 * srcset: no image optimisation runs on Vercel. The blurred preview sits behind
 * it as a background until the photo arrives.
 */
export function StayImage({
  photo,
  alt,
  sizes,
  eager = false,
  priority = false,
  fit = "cover",
  className,
  draggable,
}: StayImageProps) {
  return (
    <img
      src={photoUrl(photo, 960)}
      srcSet={photoSrcSet(photo)}
      sizes={sizes}
      alt={alt}
      width={photo.width}
      height={photo.height}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      fetchPriority={priority ? "high" : undefined}
      draggable={draggable}
      className={cn(
        "absolute inset-0 size-full bg-cover bg-center",
        fit === "cover" ? "object-cover" : "object-contain",
        className,
      )}
      style={fit === "cover" && photo.blur ? { backgroundImage: `url("${photo.blur}")` } : undefined}
    />
  );
}
