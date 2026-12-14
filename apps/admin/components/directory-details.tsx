"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Copy01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Button } from "@orbit/ui/components/button";
import { Card, CardContent } from "@orbit/ui/components/card";
import { TabsContent } from "@orbit/ui/components/tabs";

const format = new Intl.DateTimeFormat("en", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

/** Displays account and session timestamps in the same time zone. */
export function timestamp(value?: string) {
  return value ? (
    <time dateTime={value}>{format.format(new Date(value))} UTC</time>
  ) : (
    "Not recorded"
  );
}

/** Copies an identifier and announces the clipboard result. */
export function CopyValue({ label, value }: { label: string; value: string }) {
  const [feedback, setFeedback] = useState("");
  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(""), 1800);
    return () => window.clearTimeout(timer);
  }, [feedback]);
  /** Shows success only after the browser writes the value. */
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setFeedback("Copied");
    } catch {
      setFeedback("Copy failed");
    }
  }
  return (
    <div className="flex min-w-0 items-center gap-1">
      <span className="wrap-anywhere">{value}</span>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={`Copy ${label}`}
        title={`Copy ${label}`}
        onClick={() => void copy()}
      >
        <HugeiconsIcon
          aria-hidden="true"
          key={feedback}
          icon={feedback === "Copied" ? Tick02Icon : Copy01Icon}
          className={
            feedback === "Copied"
              ? "motion-safe:animate-in motion-safe:zoom-in-75"
              : ""
          }
        />
      </Button>
      <span
        role="status"
        className={
          feedback === "Copy failed" ? "text-xs text-destructive" : "sr-only"
        }
      >
        {feedback}
      </span>
    </div>
  );
}

/** Lists labeled directory fields, including an explicit fallback for missing values. */
export function DetailFields({ fields }: { fields: [string, ReactNode][] }) {
  return (
    <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
      {fields.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-sm text-muted-foreground">{label}</dt>
          <dd className="mt-1 wrap-anywhere text-sm">
            {value ?? "Not recorded"}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Groups directory fields in a labeled tab panel. */
export function DetailPanel({
  tab,
  fields,
}: {
  tab: string;
  fields: [string, ReactNode][];
}) {
  return (
    <TabsContent value={tab}>
      <Card>
        <CardContent>
          <DetailFields fields={fields} />
        </CardContent>
      </Card>
    </TabsContent>
  );
}
