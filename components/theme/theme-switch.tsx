"use client";

import { useEffect, useId, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Check, Monitor, Moon, Sun, SunMoon } from "lucide-react";
import { useThemeChoice } from "./area-theme-marker";
import { themeChoiceFrom, themeCookieString, type ThemeChoice } from "@/lib/theme/choice";
import { applyThemeChoice } from "@/lib/theme/apply";
import { FOCUS_OUTLINE } from "@/lib/ui/focus";

const OPTIONS = [
  { value: "dark", label: "Dark", icon: Moon },
  { value: "light", label: "Light", icon: Sun },
  { value: "system", label: "Match my device", icon: Monitor },
] as const;

/** The choice shown, and how to change it: the page changes at once, then the server re-reads it. */
function useThemeSetting() {
  const saved = useThemeChoice();
  const [choice, setChoice] = useState<ThemeChoice>(saved);
  const router = useRouter();
  useEffect(() => setChoice(saved), [saved]);

  const choose = (value: string) => {
    const next = themeChoiceFrom(value);
    setChoice(next);
    document.cookie = themeCookieString(next, window.location.host, window.location.protocol === "https:");
    applyThemeChoice(next, document, window);
    router.refresh(); // the markers and the phone's bar colour come from the server
  };
  return { choice, choose };
}

/** Dark, Light or Match my device: a button in the admin and client portal, or in the footer of CineFlow's own pages. */
export function ThemeSwitch({ variant }: { variant: "button" | "footer" }) {
  const pathname = usePathname();
  // The landing page is always dark, so a choice there would do nothing.
  if (variant === "footer" && pathname === "/") return null;
  return variant === "button" ? <ThemeButton /> : <FooterChoices />;
}

/** The top bar's button: its picture shows the choice (moon, sun, or both for the device's). */
function ThemeButton() {
  const { choice, choose } = useThemeSetting();
  const label = OPTIONS.find((option) => option.value === choice)!.label;
  const Icon = choice === "system" ? SunMoon : choice === "light" ? Sun : Moon;
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        aria-label={`Theme: ${label}`}
        title="Theme"
        className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-control hover:text-ink sm:min-h-8 sm:min-w-8 ${FOCUS_OUTLINE}`}
      >
        <Icon className="size-3.5" aria-hidden="true" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          className="z-50 min-w-[200px] rounded-xl border border-line bg-panel/98 p-1.5 shadow-2xl shadow-scrim/80 backdrop-blur-xl focus:outline-none"
        >
          {/* Handed the choice, so the button's picture changes with the tick. */}
          <ThemeMenuChoices setting={{ choice, choose }} />
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

/** The three choices, as items of a dropdown menu. */
export function ThemeMenuChoices({ setting }: { setting?: ReturnType<typeof useThemeSetting> }) {
  const own = useThemeSetting();
  const { choice, choose } = setting ?? own;
  return (
    <>
      <DropdownMenu.Label className="px-3 pb-1 pt-2 text-[11px] font-mono uppercase tracking-widest text-ink-muted">Theme</DropdownMenu.Label>
      <DropdownMenu.RadioGroup value={choice} onValueChange={choose} aria-label="Theme">
        {OPTIONS.map(({ value, label, icon: Icon }) => (
          <DropdownMenu.RadioItem
            key={value}
            value={value}
            className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm text-ink-soft outline-none data-[highlighted]:bg-control/80"
          >
            <Icon className="size-3.5 text-ink-muted" aria-hidden="true" />
            <span className="flex-1">{label}</span>
            <DropdownMenu.ItemIndicator>
              <Check className="size-3.5 text-ink-amber-400" aria-hidden="true" />
            </DropdownMenu.ItemIndicator>
          </DropdownMenu.RadioItem>
        ))}
      </DropdownMenu.RadioGroup>
    </>
  );
}

function FooterChoices() {
  const { choice, choose } = useThemeSetting();
  const name = useId();
  return (
    <fieldset className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-4 pb-10 sm:px-6 lg:px-8">
      <legend className="float-left mr-2 flex min-h-11 items-center text-xs font-mono uppercase tracking-widest text-ink-muted">Theme</legend>
      {OPTIONS.map(({ value, label, icon: Icon }) => (
        <label
          key={value}
          className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-line px-3 text-sm text-ink-muted has-[:checked]:border-line-bold has-[:checked]:bg-raised has-[:checked]:text-ink has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-amber-500"
        >
          <input type="radio" className="size-4 accent-amber-500" name={name} value={value} checked={choice === value} onChange={() => choose(value)} />
          <Icon className="size-3.5" aria-hidden="true" />
          {label}
        </label>
      ))}
    </fieldset>
  );
}
