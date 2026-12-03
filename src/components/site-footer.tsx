import Link from "next/link";
import { Mail } from "lucide-react";
import type { Content } from "@/lib/content-types";
import { directionsUrl, emailLink, instagramUrl, stayPath, telHref, whatsappLink } from "@/lib/site";
import { BrandIcon } from "./brand-icon";
import { DoorPlate } from "./door-plate";
import { textLink } from "./ui";
import { Wordmark } from "./wordmark";

const socialLinkClass =
  "inline-flex size-11 items-center justify-center rounded-full bg-ink-raised text-white/85 transition-colors hover:bg-mustard hover:text-ink";

const footerLink = "text-mist transition-colors hover:text-white";

export function SiteFooter({ content }: { content: Content }) {
  const { business } = content.settings;
  const year = new Date().getFullYear();

  return (
    <footer className="on-ink bg-ink text-white">
      <div className="container-page grid grid-cols-2 gap-x-6 gap-y-10 py-12 md:grid-cols-12 md:gap-12 md:py-16 lg:py-20">
        <div className="col-span-2 md:col-span-4">
          <Link href="/" prefetch={false} aria-label={`${business.name}, home`} className="inline-block">
            <Wordmark className="w-24 text-mustard md:w-28" />
          </Link>
          {business.tagline ? <p className="mt-5 max-w-xs text-mist md:mt-6">{business.tagline}</p> : null}
          <ul className="mt-5 flex gap-2 md:mt-6" aria-label="Get in touch">
            {/* Phones already have one WhatsApp button on screen at all times. */}
            {business.whatsapp ? (
              <li className="max-md:hidden">
                <a
                  href={whatsappLink(business, business.bookingMessage)}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="WhatsApp"
                  className={socialLinkClass}
                >
                  <BrandIcon name="whatsapp" className="size-5" />
                </a>
              </li>
            ) : null}
            {business.instagram ? (
              <li>
                <a
                  href={instagramUrl(business)}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Instagram"
                  className={socialLinkClass}
                >
                  <BrandIcon name="instagram" className="size-5" />
                </a>
              </li>
            ) : null}
            {business.email ? (
              <li>
                <a href={emailLink(business)} aria-label="Email" className={socialLinkClass}>
                  <Mail className="size-5" aria-hidden="true" />
                </a>
              </li>
            ) : null}
          </ul>
        </div>

        <div className="md:col-span-3">
          <h2 className="text-sm font-semibold text-white">Stays</h2>
          <ul className="mt-4 space-y-2.5">
            {content.stays.map((stay) => (
              <li key={stay.id}>
                <Link href={stayPath(stay)} prefetch={false} className={`flex items-center gap-3 ${footerLink}`}>
                  {stay.unit ? <DoorPlate unit={stay.unit} className="w-12" /> : null}
                  {stay.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="md:col-span-3">
          <h2 className="text-sm font-semibold text-white">Visit</h2>
          <address className="mt-4 not-italic text-mist">
            {business.street}
            <br />
            {business.locality}, {business.region} {business.postalCode}
          </address>
          <a
            href={directionsUrl(business)}
            target="_blank"
            rel="noopener noreferrer"
            className={`mt-3 inline-block text-white ${textLink}`}
          >
            Get directions
          </a>

          {business.phones.length > 0 ? (
            <>
              <h2 className="mt-10 text-sm font-semibold text-white">Call</h2>
              <ul className="mt-4 space-y-1.5">
                {business.phones.map((phone) => (
                  <li key={phone}>
                    <a href={telHref(phone)} className={`tabular-nums ${footerLink}`}>
                      {phone}
                    </a>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </div>

        <div className="col-span-2 md:col-span-2">
          <h2 className="text-sm font-semibold text-white">Info</h2>
          <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 md:block md:space-y-2.5">
            <li>
              <Link href="/about" prefetch={false} className={footerLink}>
                About
              </Link>
            </li>
            <li>
              <Link href="/terms" prefetch={false} className={footerLink}>
                Terms &amp; conditions
              </Link>
            </li>
            <li>
              <Link href="/#contact" prefetch={false} className={footerLink}>
                Contact
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/[0.08]">
        {/* Extra bottom room on phones so the floating WhatsApp button doesn't cover the text. */}
        <div className="container-page flex flex-col gap-1 pb-24 pt-6 text-sm text-mist sm:flex-row sm:justify-between sm:pb-6">
          <p>
            © {year} {business.name}
          </p>
          <p>
            Check-in after {business.checkIn}. Checkout before {business.checkOut}.
          </p>
        </div>
      </div>
    </footer>
  );
}
