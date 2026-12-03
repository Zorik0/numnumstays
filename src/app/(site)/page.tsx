import Link from "next/link";
import { Car, Clock, Footprints, IdCard, Info, Luggage, Mail, MapPin, Phone, Wifi, Zap } from "lucide-react";
import { BrandIcon } from "@/components/brand-icon";
import { EnquiryButton } from "@/components/enquiry";
import { HeroPicker, type HeroSlide } from "@/components/hero-picker";
import { JsonLd } from "@/components/json-ld";
import { MapEmbed } from "@/components/map-embed";
import { NightWindow } from "@/components/night-window";
import { RichText } from "@/components/rich-text";
import { StaysDirectory } from "@/components/stays-directory";
import { button, compactOnPhones, textLink } from "@/components/ui";
import { Wordmark } from "@/components/wordmark";
import type { KnowIcon } from "@/lib/content-types";
import { getContent, siteTokens } from "@/lib/content";
import { cn } from "@/lib/cn";
import { pageMetadata } from "@/lib/metadata";
import {
  directionsUrl,
  emailLink,
  fillTokens,
  instagramUrl,
  photoUrl,
  siteUrl,
  stayPath,
  telHref,
  to24Hour,
  whatsappLink,
} from "@/lib/site";

export async function generateMetadata() {
  const { business } = (await getContent()).settings;
  return pageMetadata({ business, description: business.description, path: "/" });
}

const icons: Record<KnowIcon, typeof Clock> = {
  clock: Clock,
  footprints: Footprints,
  car: Car,
  zap: Zap,
  luggage: Luggage,
  "id-card": IdCard,
  wifi: Wifi,
  info: Info,
};

export default async function HomePage() {
  const content = await getContent();
  const { business, home } = content.settings;
  const tokens = siteTokens(content);
  const bookHref = whatsappLink(business, business.bookingMessage);
  const phone = business.phones[0];
  const url = siteUrl();

  const slides: HeroSlide[] = content.stays
    .filter((stay) => stay.photos.length > 0)
    .map((stay) => ({
      slug: stay.slug,
      unit: stay.unit,
      name: stay.name,
      type: stay.type,
      guests: stay.guests,
      href: stayPath(stay),
      photo: stay.photos[0],
    }));

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "LodgingBusiness",
    name: business.name,
    description: business.description,
    url,
    logo: `${url}/logo.png`,
    image: content.stays.filter((stay) => stay.photos[0]).map((stay) => photoUrl(stay.photos[0], 1600)),
    telephone: phone ? telHref(phone).slice(4) : undefined,
    email: business.email || undefined,
    address: {
      "@type": "PostalAddress",
      streetAddress: business.street,
      addressLocality: business.locality,
      addressRegion: business.region,
      postalCode: business.postalCode,
      addressCountry: "IN",
    },
    geo: { "@type": "GeoCoordinates", latitude: business.lat, longitude: business.lng },
    checkinTime: to24Hour(business.checkIn),
    checkoutTime: to24Hour(business.checkOut),
    sameAs: business.instagram ? [instagramUrl(business)] : undefined,
    containsPlace: content.stays.map((stay) => ({
      "@type": "Accommodation",
      name: stay.name,
      url: `${url}${stayPath(stay)}`,
      occupancy: { "@type": "QuantitativeValue", maxValue: stay.guests },
    })),
  };

  return (
    <>
      <JsonLd data={structuredData} />

      {/* Hero: the logo at full size beside a window onto each stay. */}
      <section className="on-ink overflow-hidden bg-ink text-white">
        <div className="container-page grid gap-9 pb-12 pt-7 sm:gap-14 sm:pb-16 sm:pt-14 lg:grid-cols-12 lg:items-center lg:gap-10 lg:pb-24 lg:pt-16">
          <div className="lg:col-span-6">
            <h1>
              <span className="sr-only">{business.name}</span>
              <Wordmark className="w-[min(60vw,15rem)] text-mustard sm:w-[22rem] xl:w-[28rem]" />
            </h1>
            {home.heroText ? (
              <p className="mt-6 max-w-md text-lead text-white/85 sm:mt-10">{fillTokens(home.heroText, tokens)}</p>
            ) : null}
            <div data-booking-cta className="mt-6 flex flex-wrap gap-2.5 sm:mt-8 sm:gap-3">
              <a href={bookHref} target="_blank" rel="noopener noreferrer" className={cn(button.primary, compactOnPhones)}>
                <BrandIcon name="whatsapp" className="size-5" />
                Book on WhatsApp
              </a>
              <Link href="#stays" className={cn(button.ghostOnInk, compactOnPhones)}>
                See the stays
              </Link>
            </div>
          </div>
          {slides.length > 0 ? (
            <div className="lg:col-span-6">
              <HeroPicker slides={slides} />
            </div>
          ) : null}
        </div>
      </section>

      {/* The stays */}
      <section id="stays" aria-labelledby="stays-heading" className="py-14 sm:py-20 lg:py-28">
        <div className="container-page">
          <div className="max-w-2xl">
            <h2 id="stays-heading" className="text-section font-semibold">
              {home.staysTitle}
            </h2>
            {home.staysIntro ? (
              <p className="mt-3 text-lead text-muted sm:mt-4">{fillTokens(home.staysIntro, tokens)}</p>
            ) : null}
          </div>
          <div className="mt-10 sm:mt-14">
            <StaysDirectory content={content} swipeOnPhones />
          </div>
        </div>
      </section>

      {/* Good to know */}
      {home.know.length > 0 ? (
        <section aria-labelledby="know-heading" className="bg-lilac py-14 sm:py-20 lg:py-24">
          <div className="container-page grid gap-8 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-4">
              <h2 id="know-heading" className="text-section font-semibold">
                {home.knowTitle}
              </h2>
              {home.knowIntro ? <p className="mt-3 max-w-sm text-ink/70 sm:mt-4">{home.knowIntro}</p> : null}
            </div>
            <ul className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:col-span-8 lg:grid-cols-3">
              {home.know.map((item, index) => {
                const Icon = icons[item.icon] ?? Info;
                return (
                  <li key={index} className="rounded-xl bg-white/75 p-4 sm:p-5">
                    <span
                      aria-hidden="true"
                      className="flex size-9 items-center justify-center rounded-full bg-ink text-mustard"
                    >
                      <Icon className="size-[1.125rem]" />
                    </span>
                    <h3 className="mt-3.5 font-semibold leading-snug sm:text-lg">{item.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-ink/75 sm:text-base">
                      <RichText text={item.body} stays={content.stays} tokens={tokens} />
                    </p>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      ) : null}

      {/* How to book */}
      <section
        id="booking"
        aria-labelledby="booking-heading"
        className="on-ink overflow-hidden bg-ink py-14 text-white sm:py-20 lg:py-28"
      >
        <div className="container-page grid items-center gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-6">
            <h2 id="booking-heading" className="text-section font-semibold">
              {home.bookTitle}
            </h2>
            {home.bookIntro ? (
              <p className="mt-3 max-w-lg text-lead text-white/80 sm:mt-4">{fillTokens(home.bookIntro, tokens)}</p>
            ) : null}
            {home.steps.length > 0 ? (
              <ol className="mt-8 space-y-6 sm:mt-10 sm:space-y-7">
                {home.steps.map((step, index) => (
                  <li key={index} className="grid grid-cols-[auto_1fr] gap-4 sm:gap-5">
                    <span
                      aria-hidden="true"
                      className="flex size-10 items-center justify-center rounded-full border border-mustard/50 font-semibold tabular-nums text-mustard"
                    >
                      {index + 1}
                    </span>
                    <div>
                      <h3 className="text-xl font-semibold">{step.title}</h3>
                      <p className="mt-1 text-mist">{fillTokens(step.body, tokens)}</p>
                    </div>
                  </li>
                ))}
              </ol>
            ) : null}
            <div data-booking-cta className="mt-8 flex flex-wrap gap-2.5 sm:mt-10 sm:gap-3">
              <a href={bookHref} target="_blank" rel="noopener noreferrer" className={cn(button.primary, compactOnPhones)}>
                <BrandIcon name="whatsapp" className="size-5" />
                Book on WhatsApp
              </a>
              {phone ? (
                <a href={telHref(phone)} className={cn(button.ghostOnInk, compactOnPhones)}>
                  <Phone className="size-4" aria-hidden="true" />
                  <span className="sm:hidden">Call us</span>
                  <span className="hidden sm:inline">Call {phone}</span>
                </a>
              ) : null}
            </div>
          </div>
          <div className="lg:col-span-5 lg:col-start-8">
            <NightWindow />
          </div>
        </div>
      </section>

      {/* Find us. On phones the map comes before the contact list; on large screens it sits beside both. */}
      <section id="contact" aria-labelledby="contact-heading" className="py-14 sm:py-20 lg:py-28">
        <div className="container-page grid gap-8 lg:grid-cols-12 lg:gap-x-10 lg:gap-y-10">
          <div className="lg:col-span-5">
            <h2 id="contact-heading" className="text-section font-semibold">
              {home.contactTitle}
            </h2>
            <address className="mt-5 text-lead not-italic sm:mt-6">
              {business.street}
              <br />
              {business.locality}, {business.region} {business.postalCode}
            </address>
            {home.contactText ? <p className="mt-3 max-w-md text-muted">{fillTokens(home.contactText, tokens)}</p> : null}
            <a
              href={directionsUrl(business)}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(button.ink, compactOnPhones, "mt-6")}
            >
              <MapPin className="size-4" aria-hidden="true" />
              Get directions
            </a>
          </div>

          <MapEmbed
            business={business}
            className="aspect-[4/3] lg:col-span-7 lg:col-start-6 lg:row-span-2 lg:row-start-1 lg:aspect-auto lg:h-full lg:min-h-[32rem]"
          />

          <div className="lg:col-span-5">
            <ul className="divide-y divide-line border-y border-line">
              {business.phones.length > 0 ? (
                <ContactRow
                  icon={<Phone className="size-5" aria-hidden="true" />}
                  label="Call"
                  value={
                    <span className="flex flex-wrap gap-x-4">
                      {business.phones.map((number) => (
                        <a key={number} href={telHref(number)} className={cn("tabular-nums", textLink)}>
                          {number}
                        </a>
                      ))}
                    </span>
                  }
                />
              ) : null}
              {business.whatsapp ? (
                <ContactRow
                  icon={<BrandIcon name="whatsapp" className="size-5" />}
                  label="WhatsApp"
                  value={
                    <a href={bookHref} target="_blank" rel="noopener noreferrer" className={cn("tabular-nums", textLink)}>
                      {business.whatsapp}
                    </a>
                  }
                />
              ) : null}
              {business.email ? (
                <ContactRow
                  icon={<Mail className="size-5" aria-hidden="true" />}
                  label="Email"
                  value={
                    <a href={emailLink(business)} className={textLink}>
                      {business.email}
                    </a>
                  }
                />
              ) : null}
              {business.instagram ? (
                <ContactRow
                  icon={<BrandIcon name="instagram" className="size-5" />}
                  label="Instagram"
                  value={
                    <a href={instagramUrl(business)} target="_blank" rel="noopener noreferrer" className={textLink}>
                      @{business.instagram.replace(/^@/, "")}
                    </a>
                  }
                />
              ) : null}
            </ul>
            <EnquiryButton className={cn(button.outline, compactOnPhones, "mt-6")}>
              <Mail className="size-4" aria-hidden="true" />
              Send an enquiry
            </EnquiryButton>
          </div>
        </div>
      </section>
    </>
  );
}

function ContactRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: React.ReactNode }) {
  return (
    <li className="flex items-start gap-4 py-4">
      <span className="mt-0.5 text-muted">{icon}</span>
      <span className="w-24 shrink-0 text-muted">{label}</span>
      <span className="min-w-0 break-words">{value}</span>
    </li>
  );
}
