import Link from "next/link";
import type { Stay } from "@/lib/content-types";
import { cn } from "@/lib/cn";
import { fillTokens, stayPath, type Tokens } from "@/lib/site";
import { textLink } from "./ui";

function escape(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Text typed in the admin portal, with {checkin}-style placeholders filled in
 * and every stay name (as written on its page) turned into a link to that stay.
 */
export function RichText({
  text,
  stays,
  tokens,
  linkClassName,
}: {
  text: string;
  stays: Stay[];
  tokens: Tokens;
  linkClassName?: string;
}) {
  const filled = fillTokens(text, tokens);
  const names = stays
    .map((stay) => stay.name)
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
  if (names.length === 0) return <>{filled}</>;

  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])(${names.map(escape).join("|")})(?![\\p{L}\\p{N}])`, "gu");
  const parts = filled.split(pattern);

  return (
    <>
      {parts.map((part, index) => {
        // split() with one capture group puts the matched names at odd positions.
        const stay = index % 2 === 1 ? stays.find((candidate) => candidate.name === part) : undefined;
        if (!stay) return part;
        return (
          <Link
            key={index}
            href={stayPath(stay)}
            prefetch={false}
            className={cn("font-medium text-ink", textLink, linkClassName)}
          >
            {part}
          </Link>
        );
      })}
    </>
  );
}
