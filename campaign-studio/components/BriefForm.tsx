"use client";

import { type FormEvent, useRef, useState } from "react";
import { type Brief, briefSchema, CHANNELS } from "@/lib/shared/schema";

type Draft = Omit<Brief, "channels"> & { channels: string[] };
type Errors = Partial<Record<keyof Brief, string>>;

const BLANK: Draft = { brief: "", audience: "", product: "", tone: "", channels: [] };

const SAMPLE: Draft = {
  brief: "Launch our refillable hand soap in three cities this spring and get people to order a starter kit.",
  audience: "Renters aged 25 to 40 who want less plastic at home but find most eco products a chore",
  product: "Tide Pool starter kit: one glass bottle and three dissolvable soap tablets. Unscented, cedar or citrus.",
  tone: "Warm, dry humour",
  channels: ["Instagram", "Email", "Out-of-home"],
};

const TONES = ["Warm, dry humour", "Confident and direct", "Calm and premium", "Playful", "Expert, no jargon"];

const FIELDS = [
  { name: "brief", label: "Campaign brief", hint: "What are you launching, and what should people do?", rows: 4, max: 1500 },
  { name: "audience", label: "Target audience", hint: "Who they are and what matters to them", rows: 2, max: 500 },
  { name: "product", label: "Product details", hint: "Facts the copy may use. Nothing else will be claimed.", rows: 3, max: 1500 },
] as const;

type Props = { busy: boolean; onSubmit: (brief: Brief) => void; onCancel: () => void };

export function BriefForm({ busy, onSubmit, onCancel }: Props) {
  const [draft, setDraft] = useState<Draft>(BLANK);
  const [errors, setErrors] = useState<Errors>({});
  const form = useRef<HTMLFormElement>(null);

  function update<K extends keyof Draft>(name: K, value: Draft[K]) {
    setDraft((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const result = briefSchema.safeParse(draft);
    if (result.success) {
      setErrors({});
      onSubmit(result.data);
      return;
    }
    const next: Errors = {};
    for (const issue of result.error.issues) next[issue.path[0] as keyof Brief] ??= issue.message;
    setErrors(next);
    const first = (["brief", "audience", "product", "tone", "channels"] as const).find((name) => next[name]);
    form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
  }

  const describe = (name: keyof Brief, hint = false) =>
    [hint && `${name}-hint`, errors[name] && `${name}-error`].filter(Boolean).join(" ") || undefined;

  return (
    <form className="brief" ref={form} onSubmit={submit} noValidate aria-label="Campaign brief">
      <div className="brief-top">
        <h2>Brief</h2>
        <button type="button" className="link" onClick={() => { setDraft(SAMPLE); setErrors({}); }}>
          Use a sample
        </button>
      </div>

      {FIELDS.map(({ name, label, hint, rows, max }) => (
        <div className="field" key={name}>
          <label htmlFor={name}>{label}</label>
          <p className="hint" id={`${name}-hint`}>{hint}</p>
          <textarea
            id={name}
            name={name}
            rows={rows}
            maxLength={max}
            dir="auto"
            value={draft[name]}
            onChange={(event) => update(name, event.target.value)}
            aria-invalid={Boolean(errors[name])}
            aria-describedby={describe(name, true)}
          />
          <FieldError name={name} message={errors[name]} />
        </div>
      ))}

      <div className="field">
        <label htmlFor="tone">Tone</label>
        <input
          id="tone"
          name="tone"
          list="tones"
          maxLength={120}
          dir="auto"
          autoComplete="off"
          value={draft.tone}
          onChange={(event) => update("tone", event.target.value)}
          aria-invalid={Boolean(errors.tone)}
          aria-describedby={describe("tone")}
        />
        <datalist id="tones">{TONES.map((tone) => <option key={tone} value={tone} />)}</datalist>
        <FieldError name="tone" message={errors.tone} />
      </div>

      <fieldset className="field" aria-describedby={describe("channels")}>
        <legend>Channels</legend>
        <div className="channels">
          {CHANNELS.map((channel) => (
            <label key={channel} className="channel">
              <input
                type="checkbox"
                name="channels"
                checked={draft.channels.includes(channel)}
                onChange={(event) =>
                  update(
                    "channels",
                    event.target.checked
                      ? [...draft.channels, channel]
                      : draft.channels.filter((item) => item !== channel),
                  )
                }
              />
              <span>{channel}</span>
            </label>
          ))}
        </div>
        <FieldError name="channels" message={errors.channels} />
      </fieldset>

      <div className="brief-actions">
        <button type="submit" className="primary" aria-disabled={busy}>
          {busy ? "Generating…" : "Generate campaign"}
        </button>
        {busy && <button type="button" className="secondary" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}

function FieldError({ name, message }: { name: string; message?: string }) {
  if (!message) return null;
  return <p className="field-error" id={`${name}-error`}>{message}</p>;
}
