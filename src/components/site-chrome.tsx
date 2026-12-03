import { getContent } from "@/lib/content";
import { whatsappLink } from "@/lib/site";
import { Analytics } from "./analytics";
import { SiteFooter } from "./site-footer";
import { SiteHeader, type NavItem } from "./site-header";
import { WhatsAppFab } from "./whatsapp-fab";

/** Header, footer, floating WhatsApp button and visit counting around every public page. */
export async function SiteChrome({ children }: { children: React.ReactNode }) {
  const content = await getContent();
  const { business } = content.settings;
  const whatsappHref = whatsappLink(business, business.bookingMessage);

  // Categories ticked "Show in menu" in the admin portal get a link, if they have stays.
  const categoryLinks: NavItem[] = content.categories
    .filter((category) => category.inMenu && content.stays.some((stay) => stay.categoryId === category.id))
    .map((category) => ({ href: `/#${category.slug}`, label: category.title }));

  const nav: NavItem[] = [
    { href: "/#stays", label: "Stays" },
    ...categoryLinks,
    { href: "/#booking", label: "How to book" },
    { href: "/about", label: "About" },
    { href: "/#contact", label: "Contact" },
  ];

  return (
    <>
      <a
        href="#main"
        className="sr-only z-50 rounded-full bg-mustard px-5 py-3 font-semibold text-ink focus:not-sr-only focus:fixed focus:left-4 focus:top-3"
      >
        Skip to content
      </a>
      <SiteHeader nav={nav} whatsappHref={whatsappHref} phone={business.phones[0]} />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter content={content} />
      <WhatsAppFab href={whatsappHref} />
      <Analytics />
    </>
  );
}
