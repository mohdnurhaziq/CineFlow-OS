"use client";

import { createContext, useContext } from "react";
import { usePathname } from "next/navigation";
import { ThemeMarker } from "./theme-marker";
import { isPersonalArea, type ThemeChoice } from "@/lib/theme/choice";

const Choice = createContext<ThemeChoice>("dark");

/** The person's saved choice, as the server read it. */
export const useThemeChoice = () => useContext(Choice);

/** Hands the person's choice, read on the server, to the studio's loading screen and the theme switch. */
export function ThemeChoiceProvider({ choice, children }: { choice: ThemeChoice; children: React.ReactNode }) {
  return <Choice.Provider value={choice}>{children}</Choice.Provider>;
}

/**
 * The studio folder's loading screen also covers the admin and the client portal, before their own
 * layouts (and markers) have arrived. On the way there it takes the person's choice, so the
 * website's theme doesn't flash first.
 */
export function AreaThemeMarker() {
  const choice = useContext(Choice);
  const pathname = usePathname();
  return pathname && isPersonalArea(pathname) ? <ThemeMarker user={choice} /> : null;
}
