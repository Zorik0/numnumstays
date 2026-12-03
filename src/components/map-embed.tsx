import type { Business } from "@/lib/content-types";
import { cn } from "@/lib/cn";
import { mapEmbedUrl } from "@/lib/site";

export function MapEmbed({ business, className }: { business: Business; className?: string }) {
  return (
    <div className={cn("relative overflow-hidden rounded-xl border border-line bg-lilac", className)}>
      <iframe
        title={`Map of ${business.name}${business.street ? ` on ${business.street}` : ""}`}
        src={mapEmbedUrl(business)}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        allowFullScreen
        className="absolute inset-0 size-full border-0"
      />
    </div>
  );
}
