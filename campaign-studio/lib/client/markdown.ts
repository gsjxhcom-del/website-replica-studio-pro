import type { Campaign } from "@/lib/shared/schema";

export const PHASES = ["Before launch", "Launch day", "After launch"] as const;

export function campaignToMarkdown(campaign: Campaign): string {
  return [
    `# ${campaign.name}`,
    campaign.concept,
    "## Copy variants",
    ...campaign.variants.map((v) => `### ${v.headline}\n\n_${v.angle}_\n\n${v.body}`),
    "## Launch checklist",
    ...PHASES.map((phase) => {
      const tasks = campaign.checklist.filter((item) => item.phase === phase);
      return tasks.length ? `### ${phase}\n\n${tasks.map((t) => `- [ ] ${t.task}`).join("\n")}` : "";
    }).filter(Boolean),
    "## Image prompts",
    ...campaign.imagePrompts.map((p) => `### ${p.title} (${p.format})\n\n${p.prompt}`),
  ].join("\n\n") + "\n";
}
