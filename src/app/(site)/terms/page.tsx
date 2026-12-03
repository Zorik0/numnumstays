import { BrandIcon } from "@/components/brand-icon";
import { button, textLink } from "@/components/ui";
import { getContent, siteTokens } from "@/lib/content";
import { cn } from "@/lib/cn";
import { pageMetadata } from "@/lib/metadata";
import { fillTokens, telHref, whatsappLink } from "@/lib/site";

export async function generateMetadata() {
  const content = await getContent();
  const { business, terms } = content.settings;
  return pageMetadata({
    business,
    title: terms.title,
    description: fillTokens(terms.description, siteTokens(content)),
    path: "/terms",
  });
}

export default async function TermsPage() {
  const content = await getContent();
  const { business, terms } = content.settings;
  const tokens = siteTokens(content);
  const phone = business.phones[0];

  // "{phone}" in the questions text becomes a tappable number.
  const [beforePhone, afterPhone] = terms.questionsText.split("{phone}");

  return (
    <div className="container-page py-14 lg:py-20">
      <div className="max-w-2xl">
        <h1 className="text-title font-bold uppercase">{terms.title}</h1>
        {terms.intro ? <p className="mt-6 text-lead text-muted">{fillTokens(terms.intro, tokens)}</p> : null}

        {terms.items.length > 0 ? (
          <ol className="mt-12 border-t border-line">
            {terms.items.map((term, index) => (
              <li key={index} className="grid grid-cols-[2.5rem_1fr] items-baseline border-b border-line py-5 text-lg">
                <span className="font-semibold tabular-nums text-muted">{index + 1}.</span>
                <span>{fillTokens(term, tokens)}</span>
              </li>
            ))}
          </ol>
        ) : null}

        {terms.checkinTitle ? (
          <>
            <h2 className="mt-14 text-2xl font-semibold tracking-tight">{terms.checkinTitle}</h2>
            <p className="mt-3 text-muted">{fillTokens(terms.checkinText, tokens)}</p>
          </>
        ) : null}

        {terms.questionsTitle ? (
          <>
            <h2 className="mt-14 text-2xl font-semibold tracking-tight">{terms.questionsTitle}</h2>
            <p className="mt-3 text-muted">
              {fillTokens(beforePhone, tokens)}
              {afterPhone !== undefined ? (
                <>
                  {phone ? (
                    <a href={telHref(phone)} className={cn("text-ink tabular-nums", textLink)}>
                      {phone}
                    </a>
                  ) : null}
                  {fillTokens(afterPhone, tokens)}
                </>
              ) : null}
            </p>
          </>
        ) : null}
        <a
          data-booking-cta
          href={whatsappLink(business, business.bookingMessage)}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(button.primary, "mt-6")}
        >
          <BrandIcon name="whatsapp" className="size-5" />
          Message us on WhatsApp
        </a>
      </div>
    </div>
  );
}
