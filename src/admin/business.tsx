"use client";

import { ExternalLink } from "lucide-react";
import type { Business } from "@/lib/content-types";
import { compact, useSetting } from "./settings";
import {
  Card,
  ErrorNote,
  ListEditor,
  LoadingBlock,
  NumberField,
  PageHeader,
  SaveBar,
  TextAreaField,
  TextField,
  useNotice,
} from "./ui";

export function BusinessDetails() {
  const notice = useNotice();
  const setting = useSetting("business");
  const { value, setValue } = setting;
  if (setting.error) return <ErrorNote>{setting.error}</ErrorNote>;
  if (!value) return <LoadingBlock />;
  const set = (patch: Partial<Business>) => setValue({ ...value, ...patch });

  function save() {
    if (!value) return;
    if (!value.name.trim()) return notice("The business needs a name.", "error");
    if (value.whatsapp && value.whatsapp.replace(/\D/g, "").length < 10) {
      return notice("The WhatsApp number looks too short. Include the country code, like +91.", "error");
    }
    if (!Number.isFinite(value.lat) || !Number.isFinite(value.lng)) {
      return notice("The map position needs both numbers.", "error");
    }
    setting.save({
      ...value,
      name: value.name.trim(),
      phones: compact(value.phones),
      instagram: value.instagram.trim().replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//, "").replace(/\/$/, ""),
      email: value.email.trim(),
    });
  }

  return (
    <>
      <PageHeader
        title="Business details"
        description="Contact details, address and times. They're used in the header, footer, booking buttons and every page that mentions them."
      />
      <div className="grid gap-6 xl:grid-cols-2 xl:items-start">
        <div className="space-y-6">
          <Card title="About the business">
            <div className="grid gap-5">
              <TextField label="Name" value={value.name} onChange={(name) => set({ name })} maxLength={60} required />
              <TextField
                label="Tagline"
                value={value.tagline}
                onChange={(tagline) => set({ tagline })}
                maxLength={120}
                hint="In the footer and the home page's title in Google"
              />
              <TextAreaField
                label="Description"
                value={value.description}
                onChange={(description) => set({ description })}
                rows={3}
                maxLength={300}
                hint="What Google and link previews show for the home page. About 150 characters."
              />
              <TextField
                label="Area"
                value={value.area}
                onChange={(area) => set({ area })}
                maxLength={60}
                hint="Like “Saket, South Delhi”. Used on stay pages and in their titles."
              />
            </div>
          </Card>

          <Card title="Times">
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField label="Check-in after" value={value.checkIn} onChange={(checkIn) => set({ checkIn })} maxLength={20} placeholder="1:00 pm" />
              <TextField label="Checkout before" value={value.checkOut} onChange={(checkOut) => set({ checkOut })} maxLength={20} placeholder="10:00 am" />
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="How guests reach you">
            <div className="grid gap-6">
              <TextField
                label="WhatsApp number"
                type="tel"
                value={value.whatsapp}
                onChange={(whatsapp) => set({ whatsapp })}
                maxLength={30}
                placeholder="+91 93100 68010"
                hint="Every Book on WhatsApp button opens a chat with this number"
              />
              <TextAreaField
                label="WhatsApp message"
                value={value.bookingMessage}
                onChange={(bookingMessage) => set({ bookingMessage })}
                rows={2}
                maxLength={300}
                hint="Typed in for the guest from the home page and menu. Stay pages use their own message (Page text, Stay pages)."
              />
              <ListEditor
                label="Phone numbers"
                hint="The first one is used for the Call buttons"
                items={value.phones}
                onChange={(phones) => set({ phones })}
                addLabel="Add a number"
                placeholder="+91 98739 19584"
                maxLength={30}
              />
              <TextField label="Email" type="email" value={value.email} onChange={(email) => set({ email })} maxLength={120} />
              <TextField
                label="Instagram"
                prefix="@"
                value={value.instagram}
                onChange={(instagram) => set({ instagram })}
                maxLength={60}
              />
            </div>
          </Card>

          <Card title="Address and map">
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField label="Street" value={value.street} onChange={(street) => set({ street })} maxLength={120} className="sm:col-span-2" />
              <TextField label="City" value={value.locality} onChange={(locality) => set({ locality })} maxLength={60} />
              <TextField label="State" value={value.region} onChange={(region) => set({ region })} maxLength={60} />
              <TextField label="PIN code" value={value.postalCode} onChange={(postalCode) => set({ postalCode })} maxLength={12} />
              <div className="hidden sm:block" />
              <NumberField label="Map latitude" value={value.lat} onChange={(lat) => set({ lat })} min={-90} max={90} step="any" />
              <NumberField label="Map longitude" value={value.lng} onChange={(lng) => set({ lng })} min={-180} max={180} step="any" />
              <p className="text-[0.8125rem] text-muted sm:col-span-2">
                To move the pin, right-click the spot in Google Maps and click the numbers at the top of the menu to copy
                them.{" "}
                <a
                  href={`https://www.google.com/maps?q=${value.lat},${value.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-ink underline underline-offset-4"
                >
                  Check the current pin
                  <ExternalLink className="size-3.5" aria-hidden="true" />
                </a>
              </p>
            </div>
          </Card>
        </div>
      </div>
      <SaveBar dirty={setting.dirty} saving={setting.saving} onDiscard={setting.discard} onSave={save} />
    </>
  );
}
