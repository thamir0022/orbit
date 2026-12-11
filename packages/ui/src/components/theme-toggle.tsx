"use client";

import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";

import { ToggleGroup, ToggleGroupItem } from "./toggle-group";
import { HugeiconsIcon } from "@hugeicons/react";
import { MonitorIcon, Moon01Icon, Sun01Icon } from "@hugeicons/core-free-icons";

type Theme = "light" | "dark" | "system";

const subscribe = () => () => {};
const getSnapshot = () => true;
const getServerSnapshot = () => false;

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );

  if (!mounted) {
    return null;
  }

  return (
    <ToggleGroup
      type="single"
      value={theme as Theme}
      onValueChange={(value) => {
        if (value) {
          setTheme(value);
        }
      }}
      variant="outline"
      size="sm"
      className="w-fit"
      aria-label="Select theme"
    >
      <ToggleGroupItem value="light" aria-label="Light theme" title="Light">
        <HugeiconsIcon icon={Sun01Icon} className="size-4" />
      </ToggleGroupItem>

      <ToggleGroupItem value="dark" aria-label="Dark theme" title="Dark">
        <HugeiconsIcon icon={Moon01Icon} className="size-4" />
      </ToggleGroupItem>

      <ToggleGroupItem value="system" aria-label="System theme" title="System">
        <HugeiconsIcon icon={MonitorIcon} className="size-4" />
      </ToggleGroupItem>
    </ToggleGroup>
  );
}
