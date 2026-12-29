"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { type Failure, requestImage, toFailure } from "@/lib/client/api";
import { type Campaign, imageRequestSchema } from "@/lib/shared/schema";

type Shot = Campaign["imagePrompts"][number];
type State =
  | { status: "loading" }
  | { status: "error"; failure: Failure }
  | { status: "ready"; url: string; edited: boolean };

export function ImageTile({ shot }: { shot: Shot }) {
  const [prompt, setPrompt] = useState(shot.prompt);
  const [state, setState] = useState<State>({ status: "loading" });
  const active = useRef<AbortController | null>(null);
  const promptId = useId();

  const generate = useCallback(
    async (text: string) => {
      active.current?.abort();
      const controller = new AbortController();
      active.current = controller;
      setState({ status: "loading" });
      try {
        const blob = await requestImage({ prompt: text, format: shot.format }, controller.signal);
        if (controller.signal.aborted) return;
        setState({ status: "ready", url: URL.createObjectURL(blob), edited: text !== shot.prompt });
      } catch (error) {
        if (!controller.signal.aborted) setState({ status: "error", failure: toFailure(error) });
      }
    },
    [shot],
  );

  useEffect(() => {
    // Deferred so React's development double-mount does not bill for two images.
    const timer = setTimeout(() => generate(shot.prompt), 0);
    return () => {
      clearTimeout(timer);
      active.current?.abort();
    };
  }, [generate, shot]);

  const url = state.status === "ready" ? state.url : null;
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  const loading = state.status === "loading";
  const valid = imageRequestSchema.shape.prompt.safeParse(prompt).success;

  return (
    <figure className="shot">
      <div className="frame" data-format={shot.format} aria-busy={loading}>
        {loading && <p className="frame-note" role="status">Generating {shot.title}…</p>}
        {state.status === "error" && (
          <div className="frame-note" role="alert">
            <p>{state.failure.message}</p>
            {state.failure.retryable && (
              <button type="button" className="secondary" onClick={() => generate(prompt)}>Try again</button>
            )}
          </div>
        )}
        {state.status === "ready" && (
          // eslint-disable-next-line @next/next/no-img-element -- object URL, nothing to optimise
          <img src={state.url} alt={state.edited ? `${shot.title}, from an edited prompt` : shot.altText} />
        )}
      </div>
      <figcaption>
        <span dir="auto">{shot.title}</span>
        {url && <a href={url} download={`campaign-${shot.format}.webp`}>Download<span className="visually-hidden"> {shot.title}</span></a>}
      </figcaption>
      <details>
        <summary>Prompt</summary>
        <label className="visually-hidden" htmlFor={promptId}>Image prompt for {shot.title}</label>
        <textarea id={promptId} rows={7} dir="auto" maxLength={4000} value={prompt} onChange={(event) => setPrompt(event.target.value)} />
        <button type="button" className="secondary" disabled={loading || !valid} onClick={() => generate(prompt)}>
          Generate again
        </button>
      </details>
    </figure>
  );
}
