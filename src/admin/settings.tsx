"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { emptySettings, type Settings, type SettingsKey } from "@/lib/content-types";
import { cn } from "@/lib/cn";
import { publishChanges } from "./publish";
import { errorMessage, supabase } from "./supabase";
import { btn, useNotice } from "./ui";

/** Loads one block of site text (like "home" or "business"), and saves it back. */
export function useSetting<K extends SettingsKey>(key: K) {
  const notice = useNotice();
  const [saved, setSaved] = useState<Settings[K] | null>(null);
  const [value, setValue] = useState<Settings[K] | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    supabase()
      .from("nn_settings")
      .select("value")
      .eq("key", key)
      .maybeSingle()
      .then(({ data, error: loadError }) => {
        if (cancelled) return;
        if (loadError) return setError(errorMessage(loadError));
        const merged = { ...emptySettings[key], ...((data?.value as object) ?? {}) } as Settings[K];
        setSaved(merged);
        setValue(merged);
      });
    return () => {
      cancelled = true;
    };
  }, [key]);

  const dirty = useMemo(() => JSON.stringify(saved) !== JSON.stringify(value), [saved, value]);

  const save = useCallback(
    async (next: Settings[K] = value as Settings[K]) => {
      setSaving(true);
      const { error: saveError } = await supabase().from("nn_settings").upsert({ key, value: next });
      setSaving(false);
      if (saveError) {
        notice(errorMessage(saveError), "error");
        return false;
      }
      setSaved(next);
      setValue(next);
      notice("Saved. The site updates in a few seconds");
      publishChanges();
      return true;
    },
    [key, notice, value],
  );

  const discard = useCallback(() => setValue(saved), [saved]);

  return { value, setValue, error, saving, dirty, save, discard };
}

/** Removes empty lines from a list of strings before saving. */
export function compact(list: string[]) {
  return list.map((item) => item.trim()).filter(Boolean);
}

/** A list of small groups of fields (like the Good to know boxes), with add, remove and reorder. */
export function ItemsEditor<T>({
  label,
  hint,
  items,
  onChange,
  blank,
  addLabel,
  renderItem,
  itemLabel,
}: {
  label: string;
  hint?: React.ReactNode;
  items: T[];
  onChange: (items: T[]) => void;
  blank: T;
  addLabel: string;
  itemLabel: string;
  renderItem: (item: T, update: (patch: Partial<T>) => void, index: number) => React.ReactNode;
}) {
  function move(index: number, delta: number) {
    const next = [...items];
    const [item] = next.splice(index, 1);
    next.splice(index + delta, 0, item);
    onChange(next);
  }
  return (
    <fieldset>
      <legend className="text-sm font-medium">{label}</legend>
      {hint ? <p className="mt-0.5 text-[0.8125rem] text-muted">{hint}</p> : null}
      <ol className="mt-3 space-y-3">
        {items.map((item, index) => (
          <li key={index} className="rounded-xl border border-ink/[0.08] bg-ink/[0.015] p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="text-sm text-muted tabular-nums">
                {itemLabel} {index + 1}
              </span>
              <div className="flex">
                <button
                  type="button"
                  className={btn.icon}
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                  aria-label={`Move ${itemLabel.toLowerCase()} ${index + 1} up`}
                >
                  <ArrowUp className="size-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className={btn.icon}
                  disabled={index === items.length - 1}
                  onClick={() => move(index, 1)}
                  aria-label={`Move ${itemLabel.toLowerCase()} ${index + 1} down`}
                >
                  <ArrowDown className="size-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className={btn.icon}
                  onClick={() => onChange(items.filter((_, i) => i !== index))}
                  aria-label={`Remove ${itemLabel.toLowerCase()} ${index + 1}`}
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>
            </div>
            {renderItem(item, (patch) => onChange(items.map((current, i) => (i === index ? { ...current, ...patch } : current))), index)}
          </li>
        ))}
      </ol>
      <button type="button" className={cn(btn.quietSmall, "mt-2")} onClick={() => onChange([...items, blank])}>
        <Plus className="size-4" aria-hidden="true" />
        {addLabel}
      </button>
    </fieldset>
  );
}

export const placeholderHint = (
  <>
    Write <code className="rounded bg-ink/[0.06] px-1">{"{checkin}"}</code>,{" "}
    <code className="rounded bg-ink/[0.06] px-1">{"{checkout}"}</code>,{" "}
    <code className="rounded bg-ink/[0.06] px-1">{"{count}"}</code> (how many stays, in words) or{" "}
    <code className="rounded bg-ink/[0.06] px-1">{"{phone}"}</code> and the site fills them in from Business details.
  </>
);
