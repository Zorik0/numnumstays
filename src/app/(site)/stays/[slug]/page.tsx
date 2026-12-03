import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { Bath, BedDouble, Building2, Car, Check, DoorOpen, Mail, MapPin, Users } from "lucide-react";
import { DoorPlate } from "@/components/door-plate";
import { EnquiryButton } from "@/components/enquiry";
import { GalleryProvider, PhotoGrid, StayMosaic } from "@/components/gallery";
import { JsonLd } from "@/components/json-ld";
import { MapEmbed } from "@/components/map-embed";
import { BookingCard, MobileBookBar } from "@/components/stay-booking";
import { StayCard } from "@/components/stay-card";
import { button, textLink } from "@/components/ui";
import { findRenamedStay, findStay, getContent, siteTokens } from "@/lib/content";
import { cn } from "@/lib/cn";
import { pageMetadata } from "@/lib/metadata";
import { directionsUrl, featuredPhotos, fillTokens, photoUrl, siteUrl, stayPath, storageUrl } from "@/lib/site";

// Stays added in the admin portal after the last deploy are built on their first visit, then cached.
export const dynamicParams = true;

export async function generateStaticParams() {
  const content = await getContent();
  return content.stays.map((stay) => ({ slug: stay.slug }));
}

export async function generateMetadata({ params }: PageProps<"/stays/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const content = await getContent();
  const stay = findStay(content, slug);
  if (!stay) return {};
  const { business } = content.settings;
  const place = business.area.split(",")[0] || business.area;
  return pageMetadata({
    business,
    title: `${stay.name}${stay.unit ? ` (${stay.unit})` : ""}, ${stay.type || "stay"}${place ? ` in ${place}` : ""}`,
    description: [stay.tagline, stay.description].filter(Boolean).join(" "),
    path: stayPath(stay),
    image: stay.shareImage
      ? { url: storageUrl(stay.shareImage), alt: `Inside ${stay.name}${stay.unit ? `, with its door plate ${stay.unit}` : ""}` }
      : undefined,
  });
}

export default async function StayPage({ params }: PageProps<"/stays/[slug]">) {
  const { slug } = await params;
  const content = await getContent();
  const stay = findStay(content, slug);
  if (!stay) {
    const renamed = findRenamedStay(content, slug);
    if (renamed) permanentRedirect(stayPath(renamed));
    notFound();
  }

  const { business, stay_page: text } = content.settings;
  const tokens = siteTokens(content);
  const photos = stay.photos;
  const otherStays = content.stays.filter((other) => other.id !== stay.id);
  const url = siteUrl();

  const facts = [
    { icon: Users, label: "Guests", value: `Up to ${stay.guests}` },
    { icon: DoorOpen, label: "Space", value: stay.bedrooms },
    { icon: BedDouble, label: "Beds", value: stay.beds },
    { icon: Bath, label: "Bathrooms", value: stay.bathrooms },
    { icon: Building2, label: "Floor", value: stay.floor },
    { icon: Car, label: "Parking", value: stay.parking },
  ].filter((fact) => fact.value);

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Accommodation",
    name: `${stay.name} at ${business.name}`,
    description: stay.description,
    url: `${url}${stayPath(stay)}`,
    image: photos.slice(0, 6).map((photo) => photoUrl(photo, 1600)),
    occupancy: { "@type": "QuantitativeValue", maxValue: stay.guests },
    address: {
      "@type": "PostalAddress",
      addressLocality: business.area || business.locality,
      addressRegion: business.region,
      addressCountry: "IN",
    },
    containedInPlace: { "@type": "LodgingBusiness", name: business.name, url },
  };

  const booking = { stay, business, text };

  return (
    <>
      <JsonLd data={structuredData} />
      <GalleryProvider photos={photos} label={stay.name}>
        <article>
          <header className="container-page pt-6 sm:pt-10">
            <nav aria-label="Breadcrumb" className="text-sm text-muted">
              <ol className="flex flex-wrap items-center gap-2">
                <li>
                  <Link href="/stays" prefetch={false} className={textLink}>
                    All stays
                  </Link>
                </li>
                <li aria-hidden="true">/</li>
                <li aria-current="page" className="text-ink">
                  {stay.name}
                </li>
              </ol>
            </nav>
            <div className="mt-8 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
              <div>
                {stay.unit ? <DoorPlate unit={stay.unit} name={stay.name} size="lg" /> : null}
                <h1 className="mt-6 text-title font-bold uppercase">{stay.name}</h1>
              </div>
              <p className="max-w-md text-lead text-muted sm:pb-1 sm:text-right">
                {[stay.type, business.area].filter(Boolean).join(" in ")}. Sleeps up to {stay.guests}.
              </p>
            </div>
          </header>

          <div className="container-page mt-8 sm:mt-10">
            <StayMosaic picks={featuredPhotos(stay)} />
          </div>

          <div className="container-page grid gap-12 py-14 lg:grid-cols-12 lg:gap-10 lg:py-20">
            <div className="lg:col-span-7">
              {stay.description ? <p className="text-lead">{stay.description}</p> : null}

              {facts.length > 0 ? (
                <dl className="mt-10 grid grid-cols-2 gap-x-6 gap-y-6 border-y border-line py-8 sm:grid-cols-3">
                  {facts.map(({ icon: Icon, label, value }) => (
                    <div key={label} className="flex gap-3">
                      <Icon className="mt-0.5 size-5 shrink-0 text-muted" aria-hidden="true" />
                      <div>
                        <dt className="text-sm text-muted">{label}</dt>
                        <dd className="mt-0.5 font-medium">{value}</dd>
                      </div>
                    </div>
                  ))}
                </dl>
              ) : null}

              {stay.highlights.length > 0 ? (
                <section aria-labelledby="highlights-heading" className="mt-12">
                  <h2 id="highlights-heading" className="text-2xl font-semibold tracking-tight">
                    What you get
                  </h2>
                  <ul className="mt-5 grid gap-x-8 gap-y-3 sm:grid-cols-2">
                    {stay.highlights.map((highlight, index) => (
                      <li key={index} className="flex gap-3">
                        <Check className="mt-1 size-4 shrink-0 text-ink" strokeWidth={2.5} aria-hidden="true" />
                        <span>{highlight}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              <section aria-labelledby="before-heading" className="mt-12 rounded-xl bg-lilac p-6 sm:p-8">
                <h2 id="before-heading" className="text-2xl font-semibold tracking-tight">
                  Before you book
                </h2>
                <ul className="mt-5 space-y-3 text-ink/80">
                  {stay.notes.map((note, index) => (
                    <Note key={index}>{note}</Note>
                  ))}
                  <Note>
                    Check-in is after {business.checkIn} and checkout is before {business.checkOut}.
                  </Note>
                  <Note>
                    Guests must show a valid ID at check-in. See our{" "}
                    <Link href="/terms" prefetch={false} className={cn("font-medium text-ink", textLink)}>
                      terms &amp; conditions
                    </Link>
                    .
                  </Note>
                </ul>
              </section>

              {/* On phones the booking card is replaced by the bar at the bottom, so the enquiry form lives here. */}
              <div className="mt-6 flex flex-col gap-4 rounded-xl border border-line p-6 sm:flex-row sm:items-center sm:justify-between lg:hidden">
                <p className="text-muted">Rather not use WhatsApp? Send your dates and we&apos;ll reply.</p>
                <EnquiryButton
                  stay={{ id: stay.id, name: stay.name, guests: stay.guests }}
                  className={cn(button.outline, "shrink-0")}
                >
                  <Mail className="size-4" aria-hidden="true" />
                  Send an enquiry
                </EnquiryButton>
              </div>

              <section aria-labelledby="where-heading" className="mt-12">
                <h2 id="where-heading" className="text-2xl font-semibold tracking-tight">
                  Where it is
                </h2>
                {text.whereText ? <p className="mt-3 text-muted">{fillTokens(text.whereText, tokens)}</p> : null}
                <MapEmbed business={business} className="mt-6 aspect-[16/10]" />
                <a
                  href={directionsUrl(business)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn(button.outline, "mt-5")}
                >
                  <MapPin className="size-4" aria-hidden="true" />
                  Get directions
                </a>
              </section>
            </div>

            <aside className="hidden lg:col-span-4 lg:col-start-9 lg:block">
              <div className="sticky top-24">
                <BookingCard {...booking} />
              </div>
            </aside>
          </div>

          {photos.length > 0 ? (
            <section aria-labelledby="photos-heading" className="container-page pb-20">
              <div className="flex items-end justify-between gap-4 border-b border-line pb-5">
                <h2 id="photos-heading" className="text-2xl font-semibold tracking-tight sm:text-3xl">
                  All photos
                </h2>
                <p className="text-muted tabular-nums">{photos.length} photos</p>
              </div>
              <div className="mt-6">
                <PhotoGrid />
              </div>
            </section>
          ) : null}
        </article>
      </GalleryProvider>

      {otherStays.length > 0 ? (
        <section aria-labelledby="more-heading" className="border-t border-line bg-white py-16 lg:py-20">
          <div className="container-page">
            <h2 id="more-heading" className="text-2xl font-semibold tracking-tight sm:text-3xl">
              More stays
            </h2>
            <div className="no-scrollbar -mx-4 mt-8 flex snap-x snap-mandatory gap-5 overflow-x-auto px-4 pb-2 lg:mx-0 lg:grid lg:grid-cols-3 lg:gap-x-6 lg:gap-y-12 lg:overflow-visible lg:px-0">
              {otherStays.map((other) => (
                <StayCard
                  key={other.id}
                  stay={other}
                  headingLevel="h3"
                  sizes="(min-width: 1280px) 400px, (min-width: 1024px) 33vw, 80vw"
                  className="w-[80%] shrink-0 snap-start sm:w-[45%] lg:w-auto"
                />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <div aria-hidden="true" className="h-20 lg:hidden" />
      <MobileBookBar {...booking} />
    </>
  );
}

function Note({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span aria-hidden="true" className="mt-[0.6rem] size-1.5 shrink-0 rounded-full bg-ink/60" />
      <span>{children}</span>
    </li>
  );
}
