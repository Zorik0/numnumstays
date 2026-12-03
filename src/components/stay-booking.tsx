import { ArrowUpRight } from "lucide-react";
import type { Business, Stay, StayPageText } from "@/lib/content-types";
import { cn } from "@/lib/cn";
import { fillTokens, telHref, whatsappLink } from "@/lib/site";
import { BrandIcon } from "./brand-icon";
import { EnquiryButton } from "./enquiry";
import { button, textLink } from "./ui";

type BookingProps = { stay: Stay; business: Business; text: StayPageText };

export function stayWhatsappLink({ stay, business, text }: BookingProps) {
  const message = fillTokens(text.bookingMessage || business.bookingMessage, { stay: stay.name, unit: stay.unit });
  return whatsappLink(business, message);
}

/** Sticky booking panel beside the stay details on large screens. */
export function BookingCard(props: BookingProps) {
  const { stay, business, text } = props;
  const phone = business.phones[0];
  return (
    <div className="on-ink rounded-xl bg-ink p-6 text-white sm:p-7">
      <h2 className="text-2xl font-semibold tracking-tight">Book {stay.name}</h2>
      {text.bookingText ? <p className="mt-2 text-mist">{text.bookingText}</p> : null}
      <div className="mt-6 grid gap-3">
        <a
          href={stayWhatsappLink(props)}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(button.primary, "w-full")}
        >
          <BrandIcon name="whatsapp" className="size-5" />
          Book on WhatsApp
        </a>
        {stay.airbnbUrl ? (
          <a href={stay.airbnbUrl} target="_blank" rel="noopener noreferrer" className={cn(button.ghostOnInk, "w-full")}>
            <BrandIcon name="airbnb" className="size-[1.125rem]" />
            Book on Airbnb
            <ArrowUpRight className="size-4 opacity-60" aria-hidden="true" />
          </a>
        ) : null}
      </div>
      {/* A div, not a p: the enquiry button brings its own dialog, which a paragraph can't contain. */}
      <div className="mt-5 text-sm text-mist">
        {phone ? (
          <>
            Prefer to talk?{" "}
            <a href={telHref(phone)} className={cn("text-white tabular-nums", textLink)}>
              Call {phone}
            </a>
            {" or "}
          </>
        ) : null}
        <EnquiryButton
          stay={{ id: stay.id, name: stay.name, guests: stay.guests }}
          className={cn("text-white", textLink)}
        >
          {phone ? "send an enquiry" : "Send an enquiry"}
        </EnquiryButton>
      </div>
      <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-white/10 pt-5 text-sm">
        <div>
          <dt className="text-mist">Check-in</dt>
          <dd className="mt-1 font-medium">After {business.checkIn}</dd>
        </div>
        <div>
          <dt className="text-mist">Checkout</dt>
          <dd className="mt-1 font-medium">Before {business.checkOut}</dd>
        </div>
      </dl>
    </div>
  );
}

/** Booking buttons pinned to the bottom of the screen on phones and tablets. */
export function MobileBookBar(props: BookingProps) {
  const { stay } = props;
  return (
    <div className="on-ink fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-ink/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-md lg:hidden">
      <div className="mx-auto flex max-w-xl gap-2">
        <a
          href={stayWhatsappLink(props)}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(button.primary, "flex-1 py-3")}
        >
          <BrandIcon name="whatsapp" className="size-5" />
          Book on WhatsApp
        </a>
        {stay.airbnbUrl ? (
          <a
            href={stay.airbnbUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(button.ghostOnInk, "px-4 py-3")}
          >
            <BrandIcon name="airbnb" className="size-[1.125rem]" />
            Airbnb
          </a>
        ) : null}
      </div>
    </div>
  );
}
