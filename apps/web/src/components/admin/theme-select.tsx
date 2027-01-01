"use client";

import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

import { FilterSelect } from "./filters";

const THEMES = { system: "System theme", light: "Light", dark: "Dark" };

export function ThemeSelect() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return (
    <FilterSelect
      label="Theme"
      value={mounted ? (theme as keyof typeof THEMES) : "system"}
      options={THEMES}
      onChange={(next) => setTheme(next ?? "system")}
      className="w-full"
    />
  );
}
