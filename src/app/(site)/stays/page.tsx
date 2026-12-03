import { StaysDirectory } from "@/components/stays-directory";
import { getContent, siteTokens } from "@/lib/content";
import { pageMetadata } from "@/lib/metadata";
import { fillTokens } from "@/lib/site";

export async function generateMetadata() {
  const content = await getContent();
  const { business, stays_page: page } = content.settings;
  return pageMetadata({
    business,
    title: page.title,
    description: fillTokens(page.description, siteTokens(content)),
    path: "/stays",
  });
}

export default async function StaysPage() {
  const content = await getContent();
  const page = content.settings.stays_page;
  return (
    <div className="container-page py-14 lg:py-20">
      <div className="max-w-2xl">
        <h1 className="text-title font-bold uppercase">{page.title}</h1>
        {page.intro ? (
          <p className="mt-6 text-lead text-muted">{fillTokens(page.intro, siteTokens(content))}</p>
        ) : null}
      </div>
      <div className="mt-16">
        <StaysDirectory content={content} headingLevel="h2" />
      </div>
    </div>
  );
}
