import Link from "next/link";
import { BrandIcon } from "@/components/brand-icon";
import { DoorPlate } from "@/components/door-plate";
import { RichText } from "@/components/rich-text";
import { StayImage } from "@/components/stay-image";
import { button, compactOnPhones } from "@/components/ui";
import { getContent, siteTokens } from "@/lib/content";
import { cn } from "@/lib/cn";
import { pageMetadata } from "@/lib/metadata";
import { fillTokens, stayPath, whatsappLink } from "@/lib/site";

export async function generateMetadata() {
  const content = await getContent();
  const { business, about } = content.settings;
  return pageMetadata({
    business,
    title: "About",
    description: fillTokens(about.description, siteTokens(content)),
    path: "/about",
  });
}

export default async function AboutPage() {
  const content = await getContent();
  const { business, about } = content.settings;
  const tokens = siteTokens(content);

  // The cover photo of up to three stays picked in the admin portal, to show how differently each is done.
  const collage = about.photos
    .map(({ stay: id, alt }) => {
      const stay = content.stays.find((candidate) => candidate.id === id);
      const photo = stay?.photos[0];
      return stay && photo ? { photo, alt: alt || `Inside ${stay.name}` } : null;
    })
    .filter((item) => item !== null)
    .slice(0, 3);

  return (
    <>
      <section className="container-page grid gap-14 py-14 lg:grid-cols-12 lg:gap-10 lg:py-20">
        <div className="lg:col-span-6">
          <h1 className="text-title font-bold uppercase">{about.title}</h1>
          {about.lead ? <p className="mt-8 text-lead">{fillTokens(about.lead, tokens)}</p> : null}
          {about.paragraphs.map((paragraph, index) => (
            <p key={index} className="mt-5 text-muted">
              <RichText text={paragraph} stays={content.stays} tokens={tokens} />
            </p>
          ))}
          <div data-booking-cta className="mt-9 flex flex-wrap gap-3">
            <a
              href={whatsappLink(business, business.bookingMessage)}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(button.primary, compactOnPhones)}
            >
              <BrandIcon name="whatsapp" className="size-5" />
              Book on WhatsApp
            </a>
            <Link href="/stays" prefetch={false} className={cn(button.outline, compactOnPhones)}>
              See the stays
            </Link>
          </div>
        </div>

        {collage.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 self-start lg:col-span-6">
            {collage.map(({ photo, alt }, index) => (
              <div
                key={photo.id}
                className={
                  index === 0
                    ? "house-frame relative col-span-2 aspect-[16/11] overflow-hidden bg-line"
                    : "relative aspect-[4/3] overflow-hidden rounded-lg bg-line"
                }
              >
                <StayImage
                  photo={photo}
                  alt={alt}
                  sizes={index === 0 ? "(min-width: 1024px) 40rem, 100vw" : "(min-width: 1024px) 20rem, 50vw"}
                  eager={index === 0}
                  priority={index === 0}
                />
              </div>
            ))}
          </div>
        ) : null}
      </section>

      {/* Like the directory board in a building lobby. */}
      <section aria-labelledby="directory-heading" className="on-ink bg-ink py-16 text-white lg:py-24">
        <div className="container-page">
          <h2 id="directory-heading" className="text-section font-semibold">
            {fillTokens(about.tableTitle, tokens)}
          </h2>
          <div className="mt-10 overflow-x-auto">
            <table className="w-full min-w-[40rem] text-left">
              <thead className="text-sm text-mist">
                <tr className="border-b border-white/10">
                  <th scope="col" className="py-3 pr-4 font-medium">
                    Door
                  </th>
                  <th scope="col" className="py-3 pr-4 font-medium">
                    Stay
                  </th>
                  <th scope="col" className="py-3 pr-4 font-medium">
                    Type
                  </th>
                  <th scope="col" className="py-3 pr-4 font-medium">
                    Sleeps
                  </th>
                  <th scope="col" className="py-3 pr-4 font-medium">
                    Floor
                  </th>
                  <th scope="col" className="py-3 font-medium">
                    Parking
                  </th>
                </tr>
              </thead>
              <tbody>
                {content.stays.map((stay) => (
                  <tr key={stay.id} className="border-b border-white/10 transition-colors hover:bg-white/[0.03]">
                    <td className="py-4 pr-4">
                      {stay.unit ? <DoorPlate unit={stay.unit} className="w-14 bg-ink-raised" /> : null}
                    </td>
                    <th scope="row" className="py-4 pr-4 font-semibold">
                      <Link href={stayPath(stay)} prefetch={false} className="underline-offset-4 hover:underline">
                        {stay.name}
                      </Link>
                    </th>
                    <td className="py-4 pr-4 text-white/85">{stay.type}</td>
                    <td className="py-4 pr-4 tabular-nums text-white/85">{stay.guests}</td>
                    <td className="py-4 pr-4 text-white/85">{stay.floor}</td>
                    <td className="py-4 text-white/85">{stay.parking}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </>
  );
}
