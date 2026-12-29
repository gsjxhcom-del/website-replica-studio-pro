"use client";

import { useEffect, useRef, useState } from "react";
import { type Failure, requestCampaign, toFailure } from "@/lib/client/api";
import type { Brief, Campaign } from "@/lib/shared/schema";
import { BriefForm } from "./BriefForm";
import { CampaignBoard } from "./CampaignBoard";
import { BoardEmpty, BoardError, BoardLoading } from "./BoardStates";

type State =
  | { status: "empty" }
  | { status: "loading" }
  | { status: "error"; failure: Failure; brief: Brief }
  | { status: "ready"; campaign: Campaign; run: number };

export function Studio() {
  const [state, setState] = useState<State>({ status: "empty" });
  const active = useRef<AbortController | null>(null);
  const board = useRef<HTMLElement>(null);
  const run = useRef(0);

  useEffect(() => () => active.current?.abort(), []);

  // Move to the result when it lands: on small screens it is below the form.
  useEffect(() => {
    if (state.status === "ready" || state.status === "error") board.current?.focus();
  }, [state]);

  async function generate(brief: Brief) {
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    setState({ status: "loading" });
    try {
      const campaign = await requestCampaign(brief, controller.signal);
      if (!controller.signal.aborted) setState({ status: "ready", campaign, run: ++run.current });
    } catch (error) {
      if (!controller.signal.aborted) setState({ status: "error", failure: toFailure(error), brief });
    }
  }

  function cancel() {
    active.current?.abort();
    setState({ status: "empty" });
  }

  const announcement = {
    empty: "",
    loading: "Writing the campaign.",
    error: "",
    ready: "Campaign ready. Images are being generated.",
  }[state.status];

  return (
    <div className="studio">
      <header className="masthead">
        <h1>Campaign Studio</h1>
      </header>
      <BriefForm busy={state.status === "loading"} onSubmit={generate} onCancel={cancel} />
      <main className="board" ref={board} tabIndex={-1} aria-label="Campaign">
        <p className="visually-hidden" role="status">{announcement}</p>
        {state.status === "empty" && <BoardEmpty />}
        {state.status === "loading" && <BoardLoading />}
        {state.status === "error" && (
          <BoardError failure={state.failure} onRetry={() => generate(state.brief)} />
        )}
        {state.status === "ready" && <CampaignBoard key={state.run} campaign={state.campaign} />}
      </main>
    </div>
  );
}
