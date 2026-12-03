"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ExternalLink, RefreshCw } from "lucide-react";
import { DoorPlate } from "@/components/door-plate";
import { cn } from "@/lib/cn";
import { storageUrl } from "@/lib/site";
import { makeShareImage, photoFiles, removeFiles } from "./images";
import { PhotoManager } from "./photo-manager";
import { publishChanges } from "./publish";
import { errorMessage, supabase } from "./supabase";
import { PHOTO_COLUMNS, SLUG_PATTERN, STAY_COLUMNS, type CategoryRow, type PhotoRow, type StayRow } from "./types";
import {
  btn,
  Card,
  ErrorNote,
  ListEditor,
  LoadingBlock,
  NumberField,
  PageHeader,
  SaveBar,
  SelectField,
  Spinner,
  TextAreaField,
  TextField,
  Toggle,
  useConfirm,
  useNotice,
} from "./ui";

type StayForm = Pick<
  StayRow,
  | "name"
  | "unit"
  | "type"
  | "category_id"
  | "slug"
  | "published"
  | "tagline"
  | "description"
  | "guests"
  | "bedrooms"
  | "beds"
  | "bathrooms"
  | "floor"
  | "parking"
  | "highlights"
  | "notes"
  | "airbnb_url"
>;

const formKeys: Array<keyof StayForm> = [
  "name",
  "unit",
  "type",
  "category_id",
  "slug",
  "published",
  "tagline",
  "description",
  "guests",
  "bedrooms",
  "beds",
  "bathrooms",
  "floor",
  "parking",
  "highlights",
  "notes",
  "airbnb_url",
];

function toForm(stay: StayRow): StayForm {
  return Object.fromEntries(formKeys.map((key) => [key, stay[key]])) as StayForm;
}

function cleaned(form: StayForm): StayForm {
  const trimList = (list: string[]) => list.map((item) => item.trim()).filter(Boolean);
  return {
    ...form,
    name: form.name.trim(),
    unit: form.unit.trim(),
    type: form.type.trim(),
    slug: form.slug.trim(),
    tagline: form.tagline.trim(),
    description: form.description.trim(),
    bedrooms: form.bedrooms.trim(),
    beds: form.beds.trim(),
    bathrooms: form.bathrooms.trim(),
    floor: form.floor.trim(),
    parking: form.parking.trim(),
    airbnb_url: form.airbnb_url.trim(),
    highlights: trimList(form.highlights),
    notes: trimList(form.notes),
  };
}

export function StayEditor() {
  const id = useSearchParams().get("id") ?? "";
  const router = useRouter();
  const notice = useNotice();
  const confirm = useConfirm();

  const [stay, setStay] = useState<StayRow | null>(null);
  const [form, setForm] = useState<StayForm | null>(null);
  const [photos, setPhotos] = useState<PhotoRow[]>([]);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [takenSlugs, setTakenSlugs] = useState<Set<string>>(new Set());
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const shareFor = useRef("");

  const load = useCallback(() => {
    const db = supabase();
    return Promise.all([
      db.from("nn_stays").select(STAY_COLUMNS).eq("id", id).maybeSingle(),
      db.from("nn_photos").select(PHOTO_COLUMNS).eq("stay_id", id).order("position").order("created_at"),
      db.from("nn_categories").select("id, slug, title, intro, layout, in_menu, position").order("position"),
      db.from("nn_stays").select("id, slug, old_slugs").neq("id", id),
    ]).then(([stayResult, photoResult, categoryResult, slugResult]) => {
      const failure = stayResult.error ?? photoResult.error ?? categoryResult.error ?? slugResult.error;
      if (failure) return setLoadError(errorMessage(failure));
      if (!stayResult.data) return setLoadError("This stay doesn't exist any more. It may have been deleted.");
      const row = stayResult.data as StayRow;
      setStay(row);
      setForm(toForm(row));
      setPhotos(photoResult.data as PhotoRow[]);
      setCategories(categoryResult.data as CategoryRow[]);
      setTakenSlugs(
        new Set((slugResult.data ?? []).flatMap((other) => [other.slug as string, ...((other.old_slugs as string[]) ?? [])])),
      );
      shareFor.current = `${row.name}|${row.unit}|${(photoResult.data as PhotoRow[])[0]?.id ?? ""}`;
    });
  }, [id]);

  useEffect(() => {
    if (id) load();
  }, [id, load]);

  const dirty = useMemo(
    () => Boolean(stay && form && JSON.stringify(toForm(stay)) !== JSON.stringify(form)),
    [stay, form],
  );

  const set = useCallback(<K extends keyof StayForm>(key: K, value: StayForm[K]) => {
    setForm((current) => (current ? { ...current, [key]: value } : current));
  }, []);

  /** Redraws the share picture when what's on it (cover, name, door number) changed. */
  const refreshShareImage = useCallback(
    async (row: StayRow, list: PhotoRow[], force = false) => {
      const cover = list[0];
      const signature = `${row.name}|${row.unit}|${cover?.id ?? ""}`;
      if (!cover || (!force && signature === shareFor.current)) return row;
      setSharing(true);
      try {
        const path = await makeShareImage({ id: row.id, name: row.name, unit: row.unit }, cover);
        const { error } = await supabase().from("nn_stays").update({ share_image: path }).eq("id", row.id);
        if (error) throw error;
        if (row.share_image) await removeFiles([row.share_image]);
        shareFor.current = signature;
        const next = { ...row, share_image: path };
        setStay((current) => (current ? { ...current, share_image: path } : current));
        return next;
      } catch (error) {
        notice(`The share picture couldn't be redrawn. ${errorMessage(error)}`, "error");
        return row;
      } finally {
        setSharing(false);
      }
    },
    [notice],
  );

  async function save() {
    if (!stay || !form) return;
    const next = cleaned(form);
    if (!next.name) return notice("Give the stay a name.", "error");
    if (!SLUG_PATTERN.test(next.slug)) {
      return notice("The web address can only use lowercase letters, numbers and single dashes.", "error");
    }
    if (takenSlugs.has(next.slug)) return notice("Another stay uses (or used) that web address. Pick another.", "error");
    if (next.airbnb_url && !/^https:\/\//.test(next.airbnb_url)) {
      return notice("The Airbnb link should start with https://", "error");
    }
    if (!Number.isFinite(next.guests) || next.guests < 1 || next.guests > 50) {
      return notice("Guests should be a number from 1 to 50.", "error");
    }
    if (next.published && !next.category_id) {
      return notice("Pick a category before putting the stay on the site.", "error");
    }
    setSaving(true);
    const { data, error } = await supabase().from("nn_stays").update(next).eq("id", stay.id).select(STAY_COLUMNS).single();
    if (error) {
      setSaving(false);
      notice(errorMessage(error), "error");
      return;
    }
    let row = data as StayRow;
    setStay(row);
    setForm(toForm(row));
    row = await refreshShareImage(row, photos);
    setSaving(false);
    notice(row.published ? "Saved. The site updates in a few seconds" : "Saved. This stay is hidden from the site");
    publishChanges();
  }

  // Photo changes save as they happen; afterwards the share picture follows the cover.
  const stayRef = useRef(stay);
  useEffect(() => {
    stayRef.current = stay;
  }, [stay]);

  async function onPhotosSettled(list: PhotoRow[]) {
    if (stayRef.current) await refreshShareImage(stayRef.current, list);
    publishChanges({ wait: 1500 });
  }

  async function deleteStay() {
    if (!stay) return;
    const ok = await confirm({
      title: `Delete ${stay.name}?`,
      body: (
        <>
          This removes the stay and its {photos.length} photos for good. To take it off the site but keep everything,
          switch off &ldquo;On the site&rdquo; instead.
        </>
      ),
      confirmLabel: "Delete for good",
      danger: true,
    });
    if (!ok) return;
    setDeleting(true);
    const { error } = await supabase().from("nn_stays").delete().eq("id", stay.id);
    if (error) {
      setDeleting(false);
      notice(errorMessage(error), "error");
      return;
    }
    await removeFiles([...photos.flatMap(photoFiles), ...(stay.share_image ? [stay.share_image] : [])]);
    // About-page photos that pointed at this stay just stop showing; nothing else refers to it.
    publishChanges({ wait: 0 });
    notice(`${stay.name} deleted`);
    router.push("/admin/stays");
  }

  const problem = id ? loadError : "No stay picked. Go back to Stays and choose one.";
  if (problem) {
    return (
      <div className="space-y-4">
        <ErrorNote>{problem}</ErrorNote>
        <Link href="/admin/stays" className={btn.secondary}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to stays
        </Link>
      </div>
    );
  }
  if (!stay || !form) return <LoadingBlock />;

  const category = categories.find((item) => item.id === form.category_id);
  const live = stay.published && Boolean(stay.category_id);

  return (
    <>
      <Link href="/admin/stays" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden="true" />
        Stays
      </Link>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            {stay.unit ? <DoorPlate unit={stay.unit} size="md" /> : null}
            {stay.name}
          </span>
        }
        description={
          live
            ? `On the site in ${categories.find((item) => item.id === stay.category_id)?.title ?? "a category"}.`
            : "Hidden from the site."
        }
        actions={
          live ? (
            <a href={`/stays/${stay.slug}`} target="_blank" rel="noopener noreferrer" className={btn.secondary}>
              <ExternalLink className="size-4" aria-hidden="true" />
              View on the site
            </a>
          ) : null
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-start">
        <div className="min-w-0 space-y-6">
          <Card title="Basics">
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField label="Name" value={form.name} onChange={(value) => set("name", value)} maxLength={60} required />
              <TextField
                label="Door number"
                value={form.unit}
                onChange={(value) => set("unit", value)}
                maxLength={12}
                hint="Shown on the door plate, like 2001 or G002"
              />
              <TextField
                label="Type"
                value={form.type}
                onChange={(value) => set("type", value)}
                maxLength={30}
                list="stay-types"
                hint="A short label for cards, like 1 BHK or Studio"
              />
              <datalist id="stay-types">
                {["3 BHK", "2 BHK", "1 BHK", "Studio", "Room"].map((type) => (
                  <option key={type} value={type} />
                ))}
              </datalist>
              <SelectField
                label="Category"
                value={form.category_id ?? ""}
                onChange={(value) => set("category_id", value || null)}
                options={[
                  ...categories.map((item) => ({ value: item.id, label: item.title })),
                  { value: "", label: "No category (not shown)" },
                ]}
                hint={category ? `Listed under “${category.title}”` : "Stays without a category aren't shown"}
              />
              <TextField
                label="Web address"
                prefix="/stays/"
                value={form.slug}
                onChange={(value) => set("slug", value.toLowerCase().replace(/\s+/g, "-"))}
                maxLength={60}
                className="sm:col-span-2"
                hint={
                  form.slug !== stay.slug
                    ? `Links to /stays/${stay.slug} will keep working and lead here.`
                    : "Lowercase letters, numbers and dashes. Changing it keeps old links working."
                }
              />
            </div>
          </Card>

          <Card title="Words" description="What guests read on the stay's card and at the top of its page">
            <div className="space-y-5">
              <TextAreaField
                label="Card line"
                value={form.tagline}
                onChange={(value) => set("tagline", value)}
                rows={2}
                maxLength={240}
                hint="One sentence under the name on cards. What it feels like and how many it sleeps."
              />
              <TextAreaField
                label="Description"
                value={form.description}
                onChange={(value) => set("description", value)}
                rows={5}
                maxLength={3000}
                hint="A paragraph for the stay's page, describing what's in the photos."
              />
            </div>
          </Card>

          <Card title="The details" description="The fact list on the stay's page. Leave a line empty to hide it.">
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              <NumberField label="Sleeps up to" value={form.guests} onChange={(value) => set("guests", value)} min={1} max={50} />
              <TextField label="Space" value={form.bedrooms} onChange={(value) => set("bedrooms", value)} maxLength={80} placeholder="1 bedroom" />
              <TextField label="Beds" value={form.beds} onChange={(value) => set("beds", value)} maxLength={80} placeholder="1 queen bed" />
              <TextField label="Bathrooms" value={form.bathrooms} onChange={(value) => set("bathrooms", value)} maxLength={80} placeholder="1 bathroom" />
              <TextField label="Floor" value={form.floor} onChange={(value) => set("floor", value)} maxLength={80} placeholder="2nd floor, with a lift" hint="The part before the comma shows on cards" />
              <TextField label="Parking" value={form.parking} onChange={(value) => set("parking", value)} maxLength={80} placeholder="Bike parking only" />
            </div>
          </Card>

          <Card title="Lists">
            <div className="space-y-8">
              <ListEditor
                label="What you get"
                hint="Each line gets a tick. Press Enter for a new line."
                items={form.highlights}
                onChange={(items) => set("highlights", items)}
                addLabel="Add a highlight"
                placeholder="Kitchen with induction cooktop"
              />
              <ListEditor
                label="Before you book"
                hint="Things a guest should know, like stairs or quiet hours. Check-in times and the ID rule are added after these."
                items={form.notes}
                onChange={(items) => set("notes", items)}
                addLabel="Add a note"
                placeholder="It's on the 3rd floor and there's no lift."
              />
            </div>
          </Card>

          <PhotoManager
            stayId={stay.id}
            stayName={stay.name}
            photos={photos}
            featured={stay.featured}
            onPhotosChange={setPhotos}
            onFeaturedChange={(featured) => setStay((current) => (current ? { ...current, featured } : current))}
            onChanged={onPhotosSettled}
          />
        </div>

        <div className="space-y-6 xl:sticky xl:top-6">
          <Card title="On the site">
            <Toggle
              checked={form.published}
              onChange={(value) => set("published", value)}
              label="Show this stay"
              description="Switch off to hide it from the site without deleting anything. Save to apply."
            />
          </Card>

          <Card title="Booking">
            <TextField
              label="Airbnb link"
              type="url"
              value={form.airbnb_url}
              onChange={(value) => set("airbnb_url", value)}
              maxLength={300}
              placeholder="https://www.airbnb.co.in/rooms/…"
              hint="Leave empty to hide the Airbnb button"
            />
          </Card>

          <Card
            title="Share picture"
            description="Shown when someone shares the stay's page on WhatsApp or social media. It's redrawn when the cover photo, name or door number changes."
          >
            <div className="relative aspect-[1200/630] overflow-hidden rounded-lg bg-ink/[0.06]">
              {stay.share_image ? (
                <img src={storageUrl(stay.share_image)} alt="" className="absolute inset-0 size-full object-cover" />
              ) : (
                <p className="absolute inset-0 flex items-center justify-center p-4 text-center text-sm text-muted">
                  Add a photo to make one
                </p>
              )}
            </div>
            <button
              type="button"
              className={cn(btn.secondary, "mt-4 w-full")}
              disabled={sharing || photos.length === 0}
              onClick={async () => {
                const row = await refreshShareImage(stay, photos, true);
                if (row !== stay) {
                  notice("Share picture redrawn");
                  publishChanges();
                }
              }}
            >
              {sharing ? <Spinner /> : <RefreshCw className="size-4" aria-hidden="true" />}
              Redraw from the cover photo
            </button>
          </Card>

          <Card title="Delete">
            <p className="text-sm text-muted">Removes the stay and all its photos for good.</p>
            <button type="button" className={cn(btn.danger, "mt-4 w-full")} onClick={deleteStay} disabled={deleting}>
              {deleting ? <Spinner /> : null}
              Delete {stay.name}
            </button>
          </Card>
        </div>
      </div>

      <SaveBar dirty={dirty} saving={saving} onSave={save} onDiscard={() => setForm(toForm(stay))} />
    </>
  );
}
