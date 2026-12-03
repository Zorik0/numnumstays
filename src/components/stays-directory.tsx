import type { Category, Content, Stay } from "@/lib/content-types";
import { cn } from "@/lib/cn";
import { StayCard } from "./stay-card";

type StaysDirectoryProps = {
  content: Content;
  headingLevel?: "h2" | "h3";
  /** On phones, show each category as a swipeable row instead of a long list. */
  swipeOnPhones?: boolean;
};

/** Every published stay, under its category, in the order set in the admin portal. */
export function StaysDirectory({ content, headingLevel = "h3", swipeOnPhones = false }: StaysDirectoryProps) {
  const cardHeading = headingLevel === "h2" ? "h3" : "h4";
  const sections = content.categories
    .map((category) => ({ category, stays: content.stays.filter((stay) => stay.categoryId === category.id) }))
    // Empty categories stay hidden, so the page never shows a heading with nothing under it.
    .filter((section) => section.stays.length > 0);

  return (
    <div className="space-y-14 md:space-y-20 lg:space-y-24">
      {sections.map(({ category, stays }) => (
        <CategorySection
          key={category.id}
          category={category}
          stays={stays}
          headingLevel={headingLevel}
          cardHeading={cardHeading}
          swipeOnPhones={swipeOnPhones}
        />
      ))}
    </div>
  );
}

function CategorySection({
  category,
  stays,
  headingLevel,
  cardHeading,
  swipeOnPhones,
}: {
  category: Category;
  stays: Stay[];
  headingLevel: "h2" | "h3";
  cardHeading: "h3" | "h4";
  swipeOnPhones: boolean;
}) {
  // From md up both variants are the same grid; they differ only on phones.
  const row = swipeOnPhones
    ? "no-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-4 px-4 pb-2 sm:-mx-6 sm:scroll-px-6 sm:px-6 md:mx-0 md:grid md:overflow-visible md:px-0 md:pb-0"
    : "grid gap-12";
  const slide = swipeOnPhones ? "w-[82%] shrink-0 snap-start sm:w-[58%] md:w-auto" : undefined;
  const phoneWidth = swipeOnPhones ? "(min-width: 640px) 58vw, 82vw" : "100vw";
  const halfWidth = `(min-width: 1280px) 600px, (min-width: 768px) 50vw, ${phoneWidth}`;
  const thirdWidth = `(min-width: 1280px) 400px, (min-width: 768px) 33vw, ${phoneWidth}`;
  const headingId = `category-${category.slug}`;

  const grid = {
    large: "md:grid-cols-2 md:gap-8",
    mixed: "md:grid-cols-6 md:gap-x-6 md:gap-y-14",
    grid: "md:grid-cols-3 md:gap-x-6 md:gap-y-14",
  }[category.layout];

  return (
    <section id={category.slug} aria-labelledby={headingId}>
      <CategoryHeader id={headingId} as={headingLevel} title={category.title} intro={category.intro} />
      <div className={cn(row, "mt-6 md:mt-8", grid)}>
        {stays.map((stay, index) => {
          const big = category.layout === "large" || (category.layout === "mixed" && index < 2);
          return (
            <StayCard
              key={stay.id}
              stay={stay}
              size={category.layout === "large" ? "lg" : "md"}
              headingLevel={cardHeading}
              sizes={big ? halfWidth : thirdWidth}
              className={cn(
                slide,
                category.layout === "mixed" && (index < 2 ? "md:col-span-3" : "md:col-span-2"),
              )}
            />
          );
        })}
      </div>
    </section>
  );
}

function CategoryHeader({
  id,
  as: Heading,
  title,
  intro,
}: {
  id: string;
  as: "h2" | "h3";
  title: string;
  intro: string;
}) {
  return (
    <div className="flex flex-col gap-1.5 border-b border-line pb-4 md:flex-row md:items-end md:justify-between md:gap-10 md:pb-5">
      <Heading id={id} className="text-2xl font-semibold tracking-tight sm:text-3xl">
        {title}
      </Heading>
      {intro ? <p className="max-w-md text-muted md:text-right">{intro}</p> : null}
    </div>
  );
}
