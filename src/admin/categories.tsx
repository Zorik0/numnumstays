"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { CategoryLayout } from "@/lib/content-types";
import { cn } from "@/lib/cn";
import { publishChanges } from "./publish";
import { DragHandle, SortableList } from "./sortable";
import { errorMessage, supabase } from "./supabase";
import { SLUG_PATTERN, slugify, type CategoryRow } from "./types";
import {
  btn,
  Card,
  ErrorNote,
  LoadingBlock,
  Modal,
  PageHeader,
  Spinner,
  TextAreaField,
  TextField,
  Toggle,
  useConfirm,
  useNotice,
} from "./ui";

const layouts: Array<{ value: CategoryLayout; label: string; description: string; shape: number[] }> = [
  { value: "large", label: "Big cards", description: "Two a row. For the homes people should see first.", shape: [3, 3] },
  { value: "mixed", label: "Two big, then smaller", description: "The first two big, the rest three a row.", shape: [3, 3, 2, 2, 2] },
  { value: "grid", label: "Three a row", description: "Even, compact cards.", shape: [2, 2, 2, 2, 2, 2] },
];

/** A tiny picture of how the cards are laid out. */
function LayoutShape({ shape }: { shape: number[] }) {
  return (
    <span aria-hidden="true" className="grid w-16 shrink-0 grid-cols-6 gap-0.5">
      {shape.map((span, index) => (
        <span key={index} className="h-2.5 rounded-[2px] bg-ink/25" style={{ gridColumn: `span ${span}` }} />
      ))}
    </span>
  );
}

type Draft = Pick<CategoryRow, "title" | "intro" | "layout" | "in_menu" | "slug">;

export function Categories() {
  const notice = useNotice();
  const confirm = useConfirm();
  const [categories, setCategories] = useState<CategoryRow[] | null>(null);
  const [counts, setCounts] = useState<Map<string, number>>(new Map());
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<CategoryRow | "new" | null>(null);

  const load = useCallback(() => {
    const db = supabase();
    return Promise.all([
      db.from("nn_categories").select("id, slug, title, intro, layout, in_menu, position").order("position").order("created_at"),
      db.from("nn_stays").select("category_id"),
    ]).then(([categoryResult, stayResult]) => {
      const failure = categoryResult.error ?? stayResult.error;
      if (failure) return setError(errorMessage(failure));
      const tally = new Map<string, number>();
      for (const row of stayResult.data ?? []) {
        if (row.category_id) tally.set(row.category_id as string, (tally.get(row.category_id as string) ?? 0) + 1);
      }
      setCounts(tally);
      setCategories(categoryResult.data as CategoryRow[]);
    });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function reorder(ordered: CategoryRow[]) {
    const previous = categories;
    setCategories(ordered.map((category, position) => ({ ...category, position })));
    const { error: reorderError } = await supabase().rpc("nn_reorder", {
      p_kind: "categories",
      p_ids: ordered.map((category) => category.id),
    });
    if (reorderError) {
      setCategories(previous);
      notice(errorMessage(reorderError), "error");
      return;
    }
    notice("New order saved. The site updates in a few seconds");
    publishChanges();
  }

  async function remove(category: CategoryRow) {
    const ok = await confirm({
      title: `Delete “${category.title}”?`,
      body: "It has no stays, so nothing else changes on the site.",
      confirmLabel: "Delete category",
      danger: true,
    });
    if (!ok) return;
    const { error: deleteError } = await supabase().from("nn_categories").delete().eq("id", category.id);
    if (deleteError) return notice(errorMessage(deleteError), "error");
    setCategories((list) => list?.filter((item) => item.id !== category.id) ?? null);
    notice("Category deleted");
    publishChanges();
  }

  if (error) return <ErrorNote>{error}</ErrorNote>;
  if (!categories) return <LoadingBlock />;

  return (
    <>
      <PageHeader
        title="Categories"
        description="The groups stays are listed in, in this order on the home page and the All stays page."
        actions={
          <button type="button" className={btn.primary} onClick={() => setEditing("new")}>
            <Plus className="size-4" aria-hidden="true" />
            Add a category
          </button>
        }
      />
      <Card>
        <SortableList
          items={categories}
          onReorder={reorder}
          className="-my-2 divide-y divide-ink/[0.06]"
          itemClassName="bg-white"
          renderItem={(category, handle) => {
            const count = counts.get(category.id) ?? 0;
            const layout = layouts.find((item) => item.value === category.layout);
            return (
              <div className="flex items-center gap-3 py-3">
                <DragHandle handle={handle} label={`Move ${category.title}`} />
                <button
                  type="button"
                  onClick={() => setEditing(category)}
                  className="group flex min-w-0 flex-1 items-center gap-4 text-left"
                >
                  {layout ? (
                    <span className="hidden sm:block">
                      <LayoutShape shape={layout.shape} />
                    </span>
                  ) : null}
                  <span className="min-w-0">
                    <span className="block truncate font-medium group-hover:underline group-hover:underline-offset-4">
                      {category.title}
                    </span>
                    <span className="block truncate text-sm text-muted">
                      {count} {count === 1 ? "stay" : "stays"} · {layout?.label}
                      {category.in_menu ? " · In the menu" : ""}
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  className={btn.iconDanger}
                  onClick={() => remove(category)}
                  disabled={count > 0}
                  aria-label={`Delete ${category.title}`}
                  title={count > 0 ? "Move or delete its stays first" : "Delete"}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </div>
            );
          }}
        />
        {categories.length === 0 ? <p className="text-muted">No categories yet.</p> : null}
      </Card>

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === "new" ? "Add a category" : "Edit category"}
      >
        {editing ? (
          <CategoryForm
            category={editing === "new" ? null : editing}
            taken={categories.filter((item) => editing === "new" || item.id !== editing.id).map((item) => item.slug)}
            position={categories.length}
            onDone={(saved) => {
              setEditing(null);
              setCategories((list) => {
                if (!list) return list;
                return list.some((item) => item.id === saved.id)
                  ? list.map((item) => (item.id === saved.id ? saved : item))
                  : [...list, saved];
              });
            }}
          />
        ) : null}
      </Modal>
    </>
  );
}

function CategoryForm({
  category,
  taken,
  position,
  onDone,
}: {
  category: CategoryRow | null;
  taken: string[];
  position: number;
  onDone: (saved: CategoryRow) => void;
}) {
  const notice = useNotice();
  const [draft, setDraft] = useState<Draft>(
    category ?? { title: "", intro: "", layout: "grid", in_menu: false, slug: "" },
  );
  const [slugTouched, setSlugTouched] = useState(Boolean(category));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const slug = useMemo(() => (slugTouched ? draft.slug : slugify(draft.title)), [slugTouched, draft]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    const title = draft.title.trim();
    if (!title) return setError("Give it a title.");
    if (!SLUG_PATTERN.test(slug)) return setError("The link name can use lowercase letters, numbers and single dashes.");
    if (taken.includes(slug)) return setError("Another category uses that link name.");
    setBusy(true);
    const values = { title, intro: draft.intro.trim(), layout: draft.layout, in_menu: draft.in_menu, slug };
    const db = supabase().from("nn_categories");
    const { data, error: saveError } = await (category
      ? db.update(values).eq("id", category.id)
      : db.insert({ ...values, position })
    )
      .select("id, slug, title, intro, layout, in_menu, position")
      .single();
    setBusy(false);
    if (saveError) return setError(errorMessage(saveError));
    notice(category ? "Category saved. The site updates in a few seconds" : "Category added");
    publishChanges();
    onDone(data as CategoryRow);
  }

  return (
    <form onSubmit={save} className="space-y-5">
      <TextField
        label="Title"
        value={draft.title}
        onChange={(title) => setDraft({ ...draft, title })}
        maxLength={80}
        required
        placeholder="Value stays"
      />
      <TextAreaField
        label="Intro"
        value={draft.intro}
        onChange={(intro) => setDraft({ ...draft, intro })}
        maxLength={400}
        rows={2}
        optional
        hint="One or two sentences beside the title"
      />
      <fieldset>
        <legend className="text-sm font-medium">Card layout</legend>
        <div className="mt-2 grid gap-2">
          {layouts.map((layout) => (
            <label
              key={layout.value}
              className={cn(
                "flex cursor-pointer items-center gap-4 rounded-lg border px-4 py-3 transition-colors",
                draft.layout === layout.value ? "border-ink bg-ink/[0.03]" : "border-ink/15 hover:border-ink/30",
              )}
            >
              <input
                type="radio"
                name="layout"
                value={layout.value}
                checked={draft.layout === layout.value}
                onChange={() => setDraft({ ...draft, layout: layout.value })}
                className="sr-only"
              />
              <LayoutShape shape={layout.shape} />
              <span>
                <span className="block text-[0.9375rem] font-medium">{layout.label}</span>
                <span className="block text-[0.8125rem] text-muted">{layout.description}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <Toggle
        checked={draft.in_menu}
        onChange={(in_menu) => setDraft({ ...draft, in_menu })}
        label="Show in the menu"
        description="Adds a link to this category in the site's top menu"
      />
      <TextField
        label="Link name"
        prefix="/#"
        value={slug}
        onChange={(value) => {
          setSlugTouched(true);
          setDraft({ ...draft, slug: value.toLowerCase().replace(/\s+/g, "-") });
        }}
        maxLength={60}
        hint="Used in links that jump to this category on the home page"
      />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      <div className="flex justify-end gap-2">
        <button type="submit" className={btn.primary} disabled={busy}>
          {busy ? <Spinner /> : null}
          {category ? "Save" : "Add category"}
        </button>
      </div>
    </form>
  );
}
