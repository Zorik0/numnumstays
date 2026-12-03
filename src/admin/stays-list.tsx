"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ExternalLink, ImageOff, Plus } from "lucide-react";
import { DoorPlate } from "@/components/door-plate";
import { photoUrl } from "@/lib/site";
import { publishChanges } from "./publish";
import { DragHandle, SortableList } from "./sortable";
import { errorMessage, supabase } from "./supabase";
import { slugify, type CategoryRow } from "./types";
import { btn, Card, EmptyState, ErrorNote, LoadingBlock, Modal, PageHeader, SelectField, Spinner, TextField, Toggle, useNotice } from "./ui";

type ListStay = {
  id: string;
  slug: string;
  old_slugs: string[];
  category_id: string | null;
  position: number;
  published: boolean;
  unit: string;
  name: string;
  type: string;
  guests: number;
};

type Cover = { stay_id: string; path: string; ext: "webp" | "jpg"; position: number };

const layoutNames = { large: "Big cards", mixed: "Two big, then smaller", grid: "Three a row" };

/** A web address for a new stay that no other stay uses, now or before. */
export function uniqueSlug(name: string, taken: Iterable<string>) {
  const used = new Set(taken);
  const base = slugify(name) || "stay";
  let slug = base;
  for (let n = 2; used.has(slug); n++) slug = `${base}-${n}`;
  return slug;
}

export function StaysList() {
  const router = useRouter();
  const notice = useNotice();
  const [categories, setCategories] = useState<CategoryRow[] | null>(null);
  const [stays, setStays] = useState<ListStay[]>([]);
  const [covers, setCovers] = useState<Map<string, Cover>>(new Map());
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);

  const load = useCallback(() => {
    const db = supabase();
    return Promise.all([
      db.from("nn_categories").select("id, slug, title, intro, layout, in_menu, position").order("position").order("created_at"),
      db
        .from("nn_stays")
        .select("id, slug, old_slugs, category_id, position, published, unit, name, type, guests")
        .order("position")
        .order("created_at"),
      db.from("nn_photos").select("stay_id, path, ext, position").order("position").order("created_at"),
    ]).then(([categoryResult, stayResult, photoResult]) => {
      const failure = categoryResult.error ?? stayResult.error ?? photoResult.error;
      if (failure) {
        setError(errorMessage(failure));
        return;
      }
      const firstPhotos = new Map<string, Cover>();
      for (const photo of (photoResult.data ?? []) as Cover[]) {
        if (!firstPhotos.has(photo.stay_id)) firstPhotos.set(photo.stay_id, photo);
      }
      setCategories(categoryResult.data as CategoryRow[]);
      setStays(stayResult.data as ListStay[]);
      setCovers(firstPhotos);
    });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function reorder(categoryId: string | null, ordered: ListStay[]) {
    const previous = stays;
    const positions = new Map(ordered.map((stay, index) => [stay.id, index]));
    setStays((list) =>
      list
        .map((stay) => (positions.has(stay.id) ? { ...stay, position: positions.get(stay.id)! } : stay))
        .sort((a, b) => a.position - b.position),
    );
    const { error: reorderError } = await supabase().rpc("nn_reorder", { p_kind: "stays", p_ids: ordered.map((s) => s.id) });
    if (reorderError) {
      setStays(previous);
      notice(errorMessage(reorderError), "error");
      return;
    }
    notice(categoryId ? "New order saved. The site updates in a few seconds" : "New order saved");
    publishChanges();
  }

  async function setPublished(stay: ListStay, published: boolean) {
    setStays((list) => list.map((item) => (item.id === stay.id ? { ...item, published } : item)));
    const { error: updateError } = await supabase().from("nn_stays").update({ published }).eq("id", stay.id);
    if (updateError) {
      setStays((list) => list.map((item) => (item.id === stay.id ? { ...item, published: !published } : item)));
      notice(errorMessage(updateError), "error");
      return;
    }
    notice(published ? `${stay.name} is on the site` : `${stay.name} is hidden from the site`);
    publishChanges();
  }

  if (error) return <ErrorNote>{error}</ErrorNote>;
  if (!categories) return <LoadingBlock />;

  const sections = [
    ...categories.map((category) => ({
      category,
      stays: stays.filter((stay) => stay.category_id === category.id),
    })),
  ];
  const orphans = stays.filter((stay) => !categories.some((category) => category.id === stay.category_id));
  const shown = stays.filter((stay) => stay.published && stay.category_id).length;

  return (
    <>
      <PageHeader
        title="Stays"
        description={`${shown} of ${stays.length} on the site. Drag the handle to change the order a category shows them in.`}
        actions={
          <button type="button" className={btn.primary} onClick={() => setAdding(true)}>
            <Plus className="size-4" aria-hidden="true" />
            Add a stay
          </button>
        }
      />

      <div className="space-y-6">
        {sections.map(({ category, stays: list }) => (
          <Card
            key={category.id}
            title={category.title}
            description={`${list.length} ${list.length === 1 ? "stay" : "stays"} · ${layoutNames[category.layout]}`}
          >
            {list.length === 0 ? (
              <p className="text-sm text-muted">
                No stays yet. This category stays hidden on the site until it has one.
              </p>
            ) : (
              <StayRows stays={list} covers={covers} onReorder={(ordered) => reorder(category.id, ordered)} onPublish={setPublished} />
            )}
          </Card>
        ))}

        {orphans.length > 0 ? (
          <Card
            title="Not in a category"
            description="These aren't on the site. Open one and pick a category to show it."
          >
            <StayRows stays={orphans} covers={covers} onReorder={(ordered) => reorder(null, ordered)} onPublish={setPublished} />
          </Card>
        ) : null}

        {stays.length === 0 && categories.length === 0 ? (
          <EmptyState title="No stays yet">Start by adding a category, then add stays to it.</EmptyState>
        ) : null}
      </div>

      <AddStay
        open={adding}
        onClose={() => setAdding(false)}
        categories={categories}
        takenSlugs={stays.flatMap((stay) => [stay.slug, ...stay.old_slugs])}
        nextPosition={(categoryId) => stays.filter((stay) => stay.category_id === categoryId).length}
        onCreated={(id) => router.push(`/admin/stays/edit?id=${id}`)}
      />
    </>
  );
}

function StayRows({
  stays,
  covers,
  onReorder,
  onPublish,
}: {
  stays: ListStay[];
  covers: Map<string, Cover>;
  onReorder: (stays: ListStay[]) => void;
  onPublish: (stay: ListStay, published: boolean) => void;
}) {
  return (
    <SortableList
      items={stays}
      onReorder={onReorder}
      className="-my-2 divide-y divide-ink/[0.06]"
      itemClassName="bg-white"
      renderItem={(stay, handle) => {
        const cover = covers.get(stay.id);
        return (
          <div className="flex items-center gap-3 py-2.5">
            <DragHandle handle={handle} label={`Move ${stay.name}`} />
            <Link
              href={`/admin/stays/edit?id=${stay.id}`}
              className="group flex min-w-0 flex-1 items-center gap-3 rounded-lg"
            >
              <span className="relative h-12 w-16 shrink-0 overflow-hidden rounded-md bg-ink/[0.06]">
                {cover ? (
                  <img src={photoUrl(cover, 480)} alt="" className="size-full object-cover" loading="lazy" />
                ) : (
                  <ImageOff className="absolute inset-0 m-auto size-4 text-ink/30" aria-hidden="true" />
                )}
              </span>
              {stay.unit ? (
                <span className="hidden shrink-0 sm:block">
                  <DoorPlate unit={stay.unit} className="w-14" />
                </span>
              ) : null}
              <span className="min-w-0">
                <span className="block truncate font-medium group-hover:underline group-hover:underline-offset-4">
                  {stay.name}
                </span>
                <span className="block truncate text-sm text-muted">
                  {stay.unit ? <span className="sm:hidden">{stay.unit} · </span> : null}
                  {[stay.type, `sleeps ${stay.guests}`].filter(Boolean).join(" · ")}
                </span>
              </span>
            </Link>
            <div className="hidden sm:block">
              <Toggle
                checked={stay.published}
                onChange={(value) => onPublish(stay, value)}
                label={<span className="text-sm font-normal">{stay.published ? "On the site" : "Hidden"}</span>}
              />
            </div>
            {stay.published ? null : <span className="shrink-0 text-xs text-[#a0281b] sm:hidden">Hidden</span>}
            <span className="hidden sm:block">
              {stay.published && stay.category_id ? (
                <a
                  href={`/stays/${stay.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={btn.icon}
                  aria-label={`View ${stay.name} on the site`}
                  title="View on the site"
                >
                  <ExternalLink className="size-4" aria-hidden="true" />
                </a>
              ) : (
                <span className="block size-9" aria-hidden="true" />
              )}
            </span>
          </div>
        );
      }}
    />
  );
}

function AddStay({
  open,
  onClose,
  categories,
  takenSlugs,
  nextPosition,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  categories: CategoryRow[];
  takenSlugs: string[];
  nextPosition: (categoryId: string | null) => number;
  onCreated: (id: string) => void;
}) {
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function create(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    setError("");
    const category = categoryId || null;
    const { data, error: insertError } = await supabase()
      .from("nn_stays")
      .insert({
        name: name.trim(),
        slug: uniqueSlug(name, takenSlugs),
        category_id: category,
        position: nextPosition(category),
        published: false,
        guests: 2,
      })
      .select("id")
      .single();
    setBusy(false);
    if (insertError) {
      setError(errorMessage(insertError));
      return;
    }
    onCreated(data.id as string);
  }

  return (
    <Modal open={open} onClose={onClose} title="Add a stay">
      <form onSubmit={create} className="space-y-4">
        <TextField label="Name" value={name} onChange={setName} maxLength={60} required placeholder="Sunny Studio" />
        <SelectField
          label="Category"
          value={categoryId}
          onChange={setCategoryId}
          options={[
            ...categories.map((category) => ({ value: category.id, label: category.title })),
            { value: "", label: "No category yet" },
          ]}
        />
        <p className="text-sm text-muted">
          It starts hidden. Add the details and photos, then switch it on when it&apos;s ready.
        </p>
        {error ? <ErrorNote>{error}</ErrorNote> : null}
        <div className="flex justify-end gap-2">
          <button type="button" className={btn.secondary} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className={btn.primary} disabled={busy || !name.trim()}>
            {busy ? <Spinner /> : null}
            Add and edit
          </button>
        </div>
      </form>
    </Modal>
  );
}
