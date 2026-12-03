"use client";

import { useEffect, useState } from "react";
import type { AboutText, HomeText, KnowIcon, StayPageText, StaysPageText, TermsText } from "@/lib/content-types";
import { cn } from "@/lib/cn";
import { errorMessage, supabase } from "./supabase";
import { compact, ItemsEditor, placeholderHint, useSetting } from "./settings";
import {
  Card,
  ErrorNote,
  inputClass,
  ListEditor,
  LoadingBlock,
  PageHeader,
  SaveBar,
  SelectField,
  TextAreaField,
  TextField,
} from "./ui";

const tabs = [
  { key: "home", label: "Home page" },
  { key: "stays_page", label: "All stays page" },
  { key: "stay_page", label: "Stay pages" },
  { key: "about", label: "About page" },
  { key: "terms", label: "Terms page" },
] as const;

type Tab = (typeof tabs)[number]["key"];

export function PageText() {
  const [tab, setTab] = useState<Tab>("home");
  return (
    <>
      <PageHeader title="Page text" description={<>Headings and paragraphs on each page. {placeholderHint}</>} />
      <div role="tablist" aria-label="Pages" className="no-scrollbar -mx-4 mb-6 flex gap-1 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        {tabs.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={tab === item.key}
            onClick={() => setTab(item.key)}
            className={cn(
              "h-9 shrink-0 rounded-lg px-3.5 text-[0.9375rem] transition-colors",
              tab === item.key ? "bg-ink text-white" : "text-ink/70 hover:bg-ink/[0.05] hover:text-ink",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div role="tabpanel">
        {tab === "home" ? <HomeForm key="home" /> : null}
        {tab === "stays_page" ? <StaysPageForm key="stays_page" /> : null}
        {tab === "stay_page" ? <StayPageForm key="stay_page" /> : null}
        {tab === "about" ? <AboutForm key="about" /> : null}
        {tab === "terms" ? <TermsForm key="terms" /> : null}
      </div>
    </>
  );
}

const knowIcons: Array<{ value: KnowIcon; label: string }> = [
  { value: "clock", label: "Clock" },
  { value: "footprints", label: "Stairs" },
  { value: "car", label: "Car" },
  { value: "zap", label: "Power" },
  { value: "luggage", label: "Luggage" },
  { value: "id-card", label: "ID card" },
  { value: "wifi", label: "Wi-Fi" },
  { value: "info", label: "Info" },
];

function HomeForm() {
  const setting = useSetting("home");
  const { value, setValue } = setting;
  if (setting.error) return <ErrorNote>{setting.error}</ErrorNote>;
  if (!value) return <LoadingBlock />;
  const set = (patch: Partial<HomeText>) => setValue({ ...value, ...patch });

  return (
    <div className="space-y-6">
      <Card title="Top of the page">
        <TextAreaField
          label="Line under the logo"
          value={value.heroText}
          onChange={(heroText) => set({ heroText })}
          rows={2}
          maxLength={300}
        />
      </Card>
      <Card title="The stays" description="The section listing every stay by category">
        <div className="grid gap-5">
          <TextField label="Heading" value={value.staysTitle} onChange={(staysTitle) => set({ staysTitle })} maxLength={80} />
          <TextAreaField label="Intro" value={value.staysIntro} onChange={(staysIntro) => set({ staysIntro })} rows={3} maxLength={500} />
        </div>
      </Card>
      <Card title="Good to know" description="The boxes on the lilac band. Stay names written in a box link to their pages.">
        <div className="grid gap-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField label="Heading" value={value.knowTitle} onChange={(knowTitle) => set({ knowTitle })} maxLength={80} />
            <TextField label="Intro" value={value.knowIntro} onChange={(knowIntro) => set({ knowIntro })} maxLength={200} />
          </div>
          <ItemsEditor
            label="Boxes"
            items={value.know}
            onChange={(know) => set({ know })}
            blank={{ icon: "info" as KnowIcon, title: "", body: "" }}
            addLabel="Add a box"
            itemLabel="Box"
            renderItem={(item, update) => (
              <div className="grid gap-4 sm:grid-cols-[10rem_1fr]">
                <SelectField label="Icon" value={item.icon} onChange={(icon) => update({ icon })} options={knowIcons} />
                <TextField label="Title" value={item.title} onChange={(title) => update({ title })} maxLength={60} />
                <TextAreaField
                  label="Text"
                  value={item.body}
                  onChange={(body) => update({ body })}
                  rows={3}
                  maxLength={400}
                  className="sm:col-span-2"
                />
              </div>
            )}
          />
        </div>
      </Card>
      <Card title="How to book">
        <div className="grid gap-5">
          <TextField label="Heading" value={value.bookTitle} onChange={(bookTitle) => set({ bookTitle })} maxLength={80} />
          <TextAreaField label="Intro" value={value.bookIntro} onChange={(bookIntro) => set({ bookIntro })} rows={2} maxLength={400} />
          <ItemsEditor
            label="Steps"
            items={value.steps}
            onChange={(steps) => set({ steps })}
            blank={{ title: "", body: "" }}
            addLabel="Add a step"
            itemLabel="Step"
            renderItem={(item, update) => (
              <div className="grid gap-4">
                <TextField label="Title" value={item.title} onChange={(title) => update({ title })} maxLength={60} />
                <TextAreaField label="Text" value={item.body} onChange={(body) => update({ body })} rows={2} maxLength={300} />
              </div>
            )}
          />
        </div>
      </Card>
      <Card title="Find us" description="The address and contact details come from Business details">
        <div className="grid gap-5">
          <TextField label="Heading" value={value.contactTitle} onChange={(contactTitle) => set({ contactTitle })} maxLength={80} />
          <TextAreaField label="Text under the address" value={value.contactText} onChange={(contactText) => set({ contactText })} rows={2} maxLength={400} />
        </div>
      </Card>
      <SaveBar
        dirty={setting.dirty}
        saving={setting.saving}
        onDiscard={setting.discard}
        onSave={() =>
          setting.save({
            ...value,
            know: value.know.filter((item) => item.title.trim() || item.body.trim()),
            steps: value.steps.filter((item) => item.title.trim() || item.body.trim()),
          })
        }
      />
    </div>
  );
}

function StaysPageForm() {
  const setting = useSetting("stays_page");
  const { value, setValue } = setting;
  if (setting.error) return <ErrorNote>{setting.error}</ErrorNote>;
  if (!value) return <LoadingBlock />;
  const set = (patch: Partial<StaysPageText>) => setValue({ ...value, ...patch });
  return (
    <div className="space-y-6">
      <Card title="All stays page" description="The page at /stays, listing every stay by category">
        <div className="grid gap-5">
          <TextField label="Heading" value={value.title} onChange={(title) => set({ title })} maxLength={80} />
          <TextAreaField label="Intro" value={value.intro} onChange={(intro) => set({ intro })} rows={3} maxLength={500} />
          <TextAreaField
            label="Search and share description"
            value={value.description}
            onChange={(description) => set({ description })}
            rows={2}
            maxLength={300}
            hint="Shown by Google under the page title, and when the link is shared. About 150 characters."
          />
        </div>
      </Card>
      <SaveBar dirty={setting.dirty} saving={setting.saving} onDiscard={setting.discard} onSave={() => setting.save()} />
    </div>
  );
}

function StayPageForm() {
  const setting = useSetting("stay_page");
  const { value, setValue } = setting;
  if (setting.error) return <ErrorNote>{setting.error}</ErrorNote>;
  if (!value) return <LoadingBlock />;
  const set = (patch: Partial<StayPageText>) => setValue({ ...value, ...patch });
  return (
    <div className="space-y-6">
      <Card title="Every stay's page" description="Text that's the same on all stay pages. Each stay's own words are under Stays.">
        <div className="grid gap-5">
          <TextAreaField
            label="Booking box text"
            value={value.bookingText}
            onChange={(bookingText) => set({ bookingText })}
            rows={2}
            maxLength={300}
            hint="Under “Book <stay name>”, above the WhatsApp button"
          />
          <TextAreaField
            label="WhatsApp message"
            value={value.bookingMessage}
            onChange={(bookingMessage) => set({ bookingMessage })}
            rows={4}
            maxLength={500}
            hint={
              <>
                Typed into WhatsApp for the guest when they tap Book. <code className="rounded bg-ink/[0.06] px-1">{"{stay}"}</code>{" "}
                becomes the stay&apos;s name and <code className="rounded bg-ink/[0.06] px-1">{"{unit}"}</code> its door number.
              </>
            }
          />
          <TextAreaField
            label="Where it is"
            value={value.whereText}
            onChange={(whereText) => set({ whereText })}
            rows={2}
            maxLength={300}
            hint="Above the map"
          />
        </div>
      </Card>
      <SaveBar dirty={setting.dirty} saving={setting.saving} onDiscard={setting.discard} onSave={() => setting.save()} />
    </div>
  );
}

function AboutForm() {
  const setting = useSetting("about");
  const { value, setValue } = setting;
  const [stays, setStays] = useState<Array<{ id: string; name: string }>>([]);
  const [stayError, setStayError] = useState("");

  useEffect(() => {
    supabase()
      .from("nn_stays")
      .select("id, name")
      .order("name")
      .then(({ data, error }) => (error ? setStayError(errorMessage(error)) : setStays(data ?? [])));
  }, []);

  if (setting.error || stayError) return <ErrorNote>{setting.error || stayError}</ErrorNote>;
  if (!value) return <LoadingBlock />;
  const set = (patch: Partial<AboutText>) => setValue({ ...value, ...patch });
  const photos = [0, 1, 2].map((index) => value.photos[index] ?? { stay: "", alt: "" });

  function setPhoto(index: number, patch: Partial<AboutText["photos"][number]>) {
    const next = photos.map((photo, i) => (i === index ? { ...photo, ...patch } : photo));
    set({ photos: next });
  }

  return (
    <div className="space-y-6">
      <Card title="Text">
        <div className="grid gap-5">
          <TextField label="Heading" value={value.title} onChange={(title) => set({ title })} maxLength={80} />
          <TextAreaField label="First paragraph" value={value.lead} onChange={(lead) => set({ lead })} rows={3} maxLength={600} hint="Shown a little larger" />
          <ListEditor
            label="More paragraphs"
            hint="Stay names written here link to their pages."
            items={value.paragraphs}
            onChange={(paragraphs) => set({ paragraphs })}
            multiline
            maxLength={1200}
            addLabel="Add a paragraph"
          />
        </div>
      </Card>
      <Card title="Photos" description="The cover photo of each stay you pick. The first one is shown largest.">
        <div className="grid gap-4">
          {photos.map((photo, index) => (
            <div key={index} className="grid gap-3 sm:grid-cols-[14rem_1fr]">
              <div>
                <label htmlFor={`about-stay-${index}`} className="block text-sm font-medium">
                  Photo {index + 1}
                </label>
                <select
                  id={`about-stay-${index}`}
                  value={photo.stay}
                  onChange={(event) => setPhoto(index, { stay: event.target.value })}
                  className={cn(inputClass, "mt-1.5 h-10")}
                >
                  <option value="">None</option>
                  {stays.map((stay) => (
                    <option key={stay.id} value={stay.id}>
                      {stay.name}
                    </option>
                  ))}
                </select>
              </div>
              <TextField
                label="What's in the photo"
                value={photo.alt}
                onChange={(alt) => setPhoto(index, { alt })}
                maxLength={200}
                optional
              />
            </div>
          ))}
        </div>
      </Card>
      <Card title="The stays table">
        <div className="grid gap-5">
          <TextField label="Heading" value={value.tableTitle} onChange={(tableTitle) => set({ tableTitle })} maxLength={100} />
          <TextAreaField
            label="Search and share description"
            value={value.description}
            onChange={(description) => set({ description })}
            rows={2}
            maxLength={300}
            hint="Shown by Google under the page title. About 150 characters."
          />
        </div>
      </Card>
      <SaveBar
        dirty={setting.dirty}
        saving={setting.saving}
        onDiscard={setting.discard}
        onSave={() =>
          setting.save({
            ...value,
            paragraphs: compact(value.paragraphs),
            photos: value.photos.filter((photo) => photo.stay),
          })
        }
      />
    </div>
  );
}

function TermsForm() {
  const setting = useSetting("terms");
  const { value, setValue } = setting;
  if (setting.error) return <ErrorNote>{setting.error}</ErrorNote>;
  if (!value) return <LoadingBlock />;
  const set = (patch: Partial<TermsText>) => setValue({ ...value, ...patch });
  return (
    <div className="space-y-6">
      <Card title="Terms">
        <div className="grid gap-5">
          <TextField label="Heading" value={value.title} onChange={(title) => set({ title })} maxLength={80} />
          <TextAreaField label="Intro" value={value.intro} onChange={(intro) => set({ intro })} rows={2} maxLength={300} />
          <ListEditor
            label="The terms"
            hint="Numbered in this order"
            items={value.items}
            onChange={(items) => set({ items })}
            multiline
            maxLength={600}
            addLabel="Add a term"
          />
        </div>
      </Card>
      <Card title="Below the terms">
        <div className="grid gap-5">
          <TextField label="Check-in heading" value={value.checkinTitle} onChange={(checkinTitle) => set({ checkinTitle })} maxLength={80} />
          <TextAreaField label="Check-in text" value={value.checkinText} onChange={(checkinText) => set({ checkinText })} rows={3} maxLength={600} />
          <TextField label="Questions heading" value={value.questionsTitle} onChange={(questionsTitle) => set({ questionsTitle })} maxLength={80} />
          <TextAreaField
            label="Questions text"
            value={value.questionsText}
            onChange={(questionsText) => set({ questionsText })}
            rows={2}
            maxLength={300}
            hint={
              <>
                <code className="rounded bg-ink/[0.06] px-1">{"{phone}"}</code> becomes the first phone number, tappable to call
              </>
            }
          />
          <TextAreaField
            label="Search and share description"
            value={value.description}
            onChange={(description) => set({ description })}
            rows={2}
            maxLength={300}
          />
        </div>
      </Card>
      <SaveBar
        dirty={setting.dirty}
        saving={setting.saving}
        onDiscard={setting.discard}
        onSave={() => setting.save({ ...value, items: compact(value.items) })}
      />
    </div>
  );
}
