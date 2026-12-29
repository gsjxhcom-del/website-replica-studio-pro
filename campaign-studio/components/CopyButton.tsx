"use client";

import { useEffect, useState } from "react";

type Props = { label: string; text: string; describe?: string };

export function CopyButton({ label, text, describe }: Props) {
  const [result, setResult] = useState<"Copied" | "Copy failed" | null>(null);

  useEffect(() => {
    if (!result) return;
    const timer = setTimeout(() => setResult(null), 2000);
    return () => clearTimeout(timer);
  }, [result]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setResult("Copied");
    } catch {
      setResult("Copy failed");
    }
  }

  return (
    <button type="button" className="link" onClick={copy}>
      <span aria-live="polite">{result ?? label}</span>
      {describe && <span className="visually-hidden"> {describe}</span>}
    </button>
  );
}
