"use client";

import { campaignToMarkdown, PHASES } from "@/lib/client/markdown";
import type { Campaign } from "@/lib/shared/schema";
import { CopyButton } from "./CopyButton";
import { ImageTile } from "./ImageTile";

export function CampaignBoard({ campaign }: { campaign: Campaign }) {
  return (
    <article className="campaign">
      <header className="concept">
        <h2 dir="auto">{campaign.name}</h2>
        <p dir="auto">{campaign.concept}</p>
        <CopyButton label="Copy campaign as Markdown" text={campaignToMarkdown(campaign)} />
      </header>

      <section aria-labelledby="images-title">
        <h3 id="images-title">Images</h3>
        <div className="images">
          {campaign.imagePrompts.map((shot, index) => <ImageTile key={index} shot={shot} />)}
        </div>
      </section>

      <section aria-labelledby="copy-title">
        <h3 id="copy-title">Copy variants</h3>
        <div className="variants">
          {campaign.variants.map((variant, index) => (
            <div className="variant" key={index}>
              <p className="angle" dir="auto">{variant.angle}</p>
              <h4 dir="auto">{variant.headline}</h4>
              <p dir="auto">{variant.body}</p>
              <CopyButton label="Copy" describe={`variant ${index + 1}`} text={`${variant.headline}\n\n${variant.body}`} />
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="checklist-title">
        <h3 id="checklist-title">Launch checklist</h3>
        <div className="checklist">
          {PHASES.map((phase) => (
            <fieldset key={phase}>
              <legend>{phase}</legend>
              {campaign.checklist
                .filter((item) => item.phase === phase)
                .map((item, index) => (
                  <label key={index}>
                    <input type="checkbox" />
                    <span dir="auto">{item.task}</span>
                  </label>
                ))}
            </fieldset>
          ))}
        </div>
      </section>
    </article>
  );
}
