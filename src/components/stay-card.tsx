import Link from "next/link";
import type { Stay } from "@/lib/content-types";
import { cn } from "@/lib/cn";
import { stayPath } from "@/lib/site";
import { DoorPlate } from "./door-plate";
import { StayImage } from "./stay-image";

type StayCardProps = {
  stay: Stay;
  /** Bigger homes get bigger cards. */
  size?: "lg" | "md";
  /** The image's rendered width at each breakpoint. */
  sizes: string;
  headingLevel?: "h2" | "h3" | "h4";
  className?: string;
};

export function StayCard({ stay, size = "md", sizes, headingLevel: Heading = "h3", className }: StayCardProps) {
  const photo = stay.photos[0];
  const floor = stay.floor.split(",")[0];

  return (
    <article className={cn("group relative flex flex-col", className)}>
      <div
        className={cn(
          "relative overflow-hidden rounded-lg bg-line",
          size === "lg" ? "aspect-[4/3]" : "aspect-[3/2]",
        )}
      >
        {photo ? (
          <StayImage
            photo={photo}
            alt={photo.alt || `Inside ${stay.name}`}
            sizes={sizes}
            className="transition-[filter] duration-300 group-hover:brightness-[0.92]"
          />
        ) : null}
        {stay.unit ? (
          <DoorPlate unit={stay.unit} size={size === "lg" ? "md" : "sm"} className="absolute left-3 top-3" />
        ) : null}
      </div>

      <Heading
        className={cn(
          "mt-5 font-bold uppercase leading-none",
          size === "lg" ? "text-card" : "text-2xl",
        )}
      >
        <Link
          href={stayPath(stay)}
          prefetch={false}
          className="outline-none decoration-2 underline-offset-[6px] group-hover:underline after:absolute after:inset-0 after:rounded-lg focus-visible:after:outline-2 focus-visible:after:outline-offset-4 focus-visible:after:outline-ink"
        >
          {stay.name}
        </Link>
      </Heading>
      {stay.tagline ? <p className="mt-2.5 text-muted">{stay.tagline}</p> : null}
      <ul className="mt-4 flex flex-wrap gap-2 text-sm" aria-label={`${stay.name} at a glance`}>
        {stay.type ? <li className="rounded-full bg-lilac px-3 py-1 font-medium">{stay.type}</li> : null}
        <li className="rounded-full border border-line px-3 py-1">Sleeps {stay.guests}</li>
        {floor ? <li className="rounded-full border border-line px-3 py-1">{floor}</li> : null}
      </ul>
    </article>
  );
}
