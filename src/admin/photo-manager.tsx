"use client";

import { useRef, useState } from "react";
import { ImagePlus, Pencil, Star, Trash2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { photoUrl } from "@/lib/site";
import { photoFiles, removeFiles, uploadPhoto } from "./images";
import { DragHandle, SortableList } from "./sortable";
import { errorMessage, supabase } from "./supabase";
import type { PhotoRow } from "./types";
import { btn, Card, inputClass, Modal, Spinner, useConfirm, useNotice } from "./ui";

const MAX_FEATURED = 5;

/**
 * All of a stay's photos. Every action here saves straight away (there's no
 * Save button to forget), then calls onChanged so the site gets refreshed.
 */
export function PhotoManager({
  stayId,
  stayName,
  photos,
  featured,
  onPhotosChange,
  onFeaturedChange,
  onChanged,
}: {
  stayId: string;
  stayName: string;
  photos: PhotoRow[];
  featured: string[];
  onPhotosChange: (photos: PhotoRow[]) => void;
  onFeaturedChange: (featured: string[]) => void;
  /** Called with the photo list as it is after the change. */
  onChanged: (photos: PhotoRow[]) => void;
}) {
  const notice = useNotice();
  const confirm = useConfirm();
  const inputRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [editing, setEditing] = useState<PhotoRow | null>(null);

  async function upload(files: File[]) {
    const images = files.filter((file) => file.type.startsWith("image/") || /\.(jpe?g|png|webp|heic|avif)$/i.test(file.name));
    if (images.length === 0) return;
    setProgress({ done: 0, total: images.length });
    let list = photos;
    let failed = 0;
    let lastError = "";
    // One at a time, so a phone doesn't run out of memory on a big batch.
    for (const [index, file] of images.entries()) {
      try {
        const row = await uploadPhoto(stayId, file, list.length);
        list = [...list, row];
        onPhotosChange(list);
      } catch (error) {
        failed++;
        lastError = errorMessage(error);
      }
      setProgress({ done: index + 1, total: images.length });
    }
    setProgress(null);
    if (failed) notice(`${failed} of ${images.length} didn't upload. ${lastError}`, "error");
    else notice(images.length === 1 ? "Photo added" : `${images.length} photos added`);
    onChanged(list);
  }

  async function reorder(ordered: PhotoRow[]) {
    const previous = photos;
    const next = ordered.map((photo, position) => ({ ...photo, position }));
    onPhotosChange(next);
    const { error } = await supabase().rpc("nn_reorder", { p_kind: "photos", p_ids: ordered.map((photo) => photo.id) });
    if (error) {
      onPhotosChange(previous);
      notice(errorMessage(error), "error");
      return;
    }
    onChanged(next);
  }

  async function toggleFeatured(photo: PhotoRow) {
    const isFeatured = featured.includes(photo.id);
    if (!isFeatured && featured.length >= MAX_FEATURED) {
      notice(`The top of the page shows ${MAX_FEATURED} photos. Unstar one first.`, "error");
      return;
    }
    const next = isFeatured ? featured.filter((id) => id !== photo.id) : [...featured, photo.id];
    const previous = featured;
    onFeaturedChange(next);
    const { error } = await supabase().from("nn_stays").update({ featured: next }).eq("id", stayId);
    if (error) {
      onFeaturedChange(previous);
      notice(errorMessage(error), "error");
      return;
    }
    onChanged(photos);
  }

  async function remove(photo: PhotoRow) {
    const ok = await confirm({
      title: "Delete this photo?",
      body: "It's removed from the site straight away. This can't be undone.",
      confirmLabel: "Delete photo",
      danger: true,
    });
    if (!ok) return;
    const { error } = await supabase().from("nn_photos").delete().eq("id", photo.id);
    if (error) {
      notice(errorMessage(error), "error");
      return;
    }
    await removeFiles(photoFiles(photo));
    const next = photos.filter((item) => item.id !== photo.id).map((item, position) => ({ ...item, position }));
    onPhotosChange(next);
    if (featured.includes(photo.id)) onFeaturedChange(featured.filter((id) => id !== photo.id));
    notice("Photo deleted");
    onChanged(next);
  }

  async function saveAlt(photo: PhotoRow, alt: string) {
    const { error } = await supabase().from("nn_photos").update({ alt }).eq("id", photo.id);
    if (error) {
      notice(errorMessage(error), "error");
      return;
    }
    const next = photos.map((item) => (item.id === photo.id ? { ...item, alt } : item));
    onPhotosChange(next);
    setEditing(null);
    notice("Description saved");
    onChanged(next);
  }

  return (
    <Card
      id="photos"
      title="Photos"
      description={`${photos.length} ${photos.length === 1 ? "photo" : "photos"}. The first is the cover on cards. Star up to ${MAX_FEATURED} for the top of the stay page. Changes here save straight away.`}
      actions={
        <button type="button" className={btn.secondary} onClick={() => inputRef.current?.click()} disabled={Boolean(progress)}>
          {progress ? <Spinner /> : <ImagePlus className="size-4" aria-hidden="true" />}
          {progress ? `Uploading ${Math.min(progress.done + 1, progress.total)} of ${progress.total}` : "Add photos"}
        </button>
      }
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = "";
          upload(files);
        }}
      />
      <div
        onDragOver={(event) => {
          if (!event.dataTransfer.types.includes("Files")) return;
          event.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(event) => {
          if (!event.dataTransfer.files.length) return;
          event.preventDefault();
          setDragOver(false);
          upload(Array.from(event.dataTransfer.files));
        }}
        className={cn("rounded-xl transition-colors", dragOver && "bg-lilac/60 outline-2 outline-dashed outline-ink/30")}
      >
        {photos.length === 0 ? (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-ink/20 px-6 py-14 text-center text-muted transition-colors hover:border-ink/40 hover:text-ink"
          >
            <ImagePlus className="size-6" strokeWidth={1.5} aria-hidden="true" />
            <span className="font-medium text-ink">Add photos</span>
            <span className="text-sm">Or drop them here. They&apos;re resized on this device before uploading.</span>
          </button>
        ) : (
          <SortableList
            items={photos}
            onReorder={reorder}
            layout="grid"
            className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
            renderItem={(photo, handle, index) => {
              const star = featured.indexOf(photo.id);
              return (
                <div className="group overflow-hidden rounded-xl border border-ink/[0.08] bg-white">
                  <div className="relative aspect-[3/2] bg-ink/[0.06]">
                    <img
                      src={photoUrl(photo, 480)}
                      alt={photo.alt || `${stayName}, photo ${index + 1}`}
                      loading="lazy"
                      className="absolute inset-0 size-full object-cover"
                      style={photo.blur ? { backgroundImage: `url("${photo.blur}")`, backgroundSize: "cover" } : undefined}
                    />
                    {index === 0 ? (
                      <span className="absolute left-2 top-2 rounded-md bg-ink px-2 py-1 text-xs font-medium text-white">
                        Cover
                      </span>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => toggleFeatured(photo)}
                      aria-pressed={star >= 0}
                      aria-label={star >= 0 ? `Unstar photo ${index + 1}` : `Star photo ${index + 1} for the top of the page`}
                      title={star >= 0 ? `Number ${star + 1} at the top of the page` : "Show at the top of the page"}
                      className={cn(
                        "absolute right-2 top-2 inline-flex h-8 min-w-8 items-center justify-center gap-1 rounded-md px-2 text-xs font-medium tabular-nums transition-colors",
                        star >= 0 ? "bg-mustard text-ink" : "bg-white/90 text-ink/60 hover:bg-white hover:text-ink",
                      )}
                    >
                      <Star className={cn("size-3.5", star >= 0 && "fill-current")} aria-hidden="true" />
                      {star >= 0 ? star + 1 : null}
                    </button>
                  </div>
                  <div className="flex items-center gap-0.5 p-1">
                    <DragHandle handle={handle} label={`Move photo ${index + 1}`} />
                    {/* Too narrow to read on phones; the pencil shows the full description. */}
                    <span className="min-w-0 flex-1 truncate px-1 text-xs tabular-nums text-muted" title={photo.alt}>
                      <span className="hidden sm:inline">{photo.alt || `Photo ${index + 1}`}</span>
                    </span>
                    <button
                      type="button"
                      className={btn.iconSmall}
                      onClick={() => setEditing(photo)}
                      aria-label={`Describe photo ${index + 1}`}
                      title="Describe this photo"
                    >
                      <Pencil className="size-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className={btn.iconDangerSmall}
                      onClick={() => remove(photo)}
                      aria-label={`Delete photo ${index + 1}`}
                      title="Delete"
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            }}
          />
        )}
      </div>

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title="Describe this photo">
        {editing ? <AltForm photo={editing} onSave={(alt) => saveAlt(editing, alt)} onCancel={() => setEditing(null)} /> : null}
      </Modal>
    </Card>
  );
}

function AltForm({ photo, onSave, onCancel }: { photo: PhotoRow; onSave: (alt: string) => void; onCancel: () => void }) {
  const [alt, setAlt] = useState(photo.alt);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSave(alt.trim());
      }}
      className="space-y-4"
    >
      <img src={photoUrl(photo, 960)} alt="" className="aspect-[3/2] w-full rounded-lg object-cover" />
      <div>
        <label htmlFor="photo-alt" className="block text-sm font-medium">
          What&apos;s in the photo
        </label>
        <input
          id="photo-alt"
          value={alt}
          maxLength={200}
          onChange={(event) => setAlt(event.target.value)}
          placeholder="The bedroom, with a pink neon sign above the bed"
          className={cn(inputClass, "mt-1.5 h-10")}
        />
        <p className="mt-1.5 text-[0.8125rem] text-muted">
          Read out to people using screen readers, and used by Google Images. One short sentence is plenty.
        </p>
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" className={btn.secondary} onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className={btn.primary}>
          Save
        </button>
      </div>
    </form>
  );
}
