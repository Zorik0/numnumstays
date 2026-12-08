"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin } from "lucide-react";
import type { Business } from "@/lib/content-types";
import { cn } from "@/lib/cn";
import { mapEmbedUrl } from "@/lib/site";

/**
 * The Google map pulls in about 470 KB of Google's scripts. A plain lazy iframe
 * starts that download as soon as the page opens (browsers load lazy frames well
 * before they scroll into view), which slows the photos down. So the iframe is only
 * added once the visitor scrolls near it; until then a pin holds its place.
 */
export function MapEmbed({ business, className }: { business: Business; className?: string }) {
  const holder = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);

  useEffect(() => {
    const element = holder.current;
    if (!element || show) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShow(true);
          observer.disconnect();
        }
      },
      { rootMargin: "300px 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [show]);

  return (
    <div ref={holder} className={cn("relative overflow-hidden rounded-xl border border-line bg-lilac", className)}>
      <MapPin className="absolute top-1/2 left-1/2 size-8 -translate-1/2 text-muted" aria-hidden="true" />
      {show ? (
        <iframe
          title={`Map of ${business.name}${business.street ? ` on ${business.street}` : ""}`}
          src={mapEmbedUrl(business)}
          referrerPolicy="no-referrer-when-downgrade"
          allowFullScreen
          className="absolute inset-0 size-full border-0"
        />
      ) : null}
    </div>
  );
}
