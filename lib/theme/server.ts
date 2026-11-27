import { cookies } from "next/headers";
import { THEME_COOKIE, themeChoiceFrom, type ThemeChoice } from "./choice";

/** The theme the person asking for this page chose. */
export async function themeChoiceOfRequest(): Promise<ThemeChoice> {
  return themeChoiceFrom((await cookies()).get(THEME_COOKIE)?.value);
}
