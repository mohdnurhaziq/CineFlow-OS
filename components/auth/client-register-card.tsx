"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ClientAuthPanel } from "@/components/auth/client-auth-panel";
import { studioPath } from "@/lib/domain-name";

interface ClientRegisterCardProps {
  tenantSlug: string;
  tenantName: string;
  defaultMode?: "register" | "login";
  inviteToken?: string;
  defaultEmail?: string;
  defaultName?: string;
  defaultPhone?: string;
  /** Where to go once signed in (a path inside this studio); the account page by default. */
  next?: string;
  googleEnabled?: boolean;
  googleError?: string | null;
}

export function ClientRegisterCard({
  tenantSlug,
  tenantName,
  defaultMode = "register",
  inviteToken,
  defaultEmail,
  defaultName,
  defaultPhone,
  next,
  googleEnabled = false,
  googleError = null,
}: ClientRegisterCardProps) {
  const router = useRouter();

  return (
    <div className="w-full max-w-md p-8 rounded-2xl bg-panel border border-line shadow-2xl space-y-5">
      <div className="space-y-2 text-center">
        <span className="text-[11px] font-mono uppercase tracking-widest text-ink-amber-400">Client Account</span>
        <h1 className="text-2xl font-bold tracking-tight text-ink">{tenantName}</h1>
        <p className="text-xs text-ink-muted">
          {inviteToken
            ? `${tenantName} set up an account for you. Choose a password to continue.`
            : "Create a quick account to book sessions, track your booking status and see your photos, invoices and deliveries in one place."}
        </p>
      </div>

      <ClientAuthPanel
        tenantSlug={tenantSlug}
        defaultMode={defaultMode}
        inviteToken={inviteToken}
        defaultEmail={defaultEmail}
        defaultName={defaultName}
        defaultPhone={defaultPhone}
        googleEnabled={googleEnabled}
        googleError={googleError}
        // One navigation only: a refresh here re-renders /register, which itself redirects signed-in
        // clients, and the two navigations race (the page could be left blank). /account is
        // dynamic, so it renders fresh with the new session; replace keeps /register out of history.
        onSuccess={() => router.replace(next || studioPath(tenantSlug, "/account"))}
      />

      <div className="flex items-center justify-between text-xs font-mono text-ink-muted">
        <Link href={studioPath(tenantSlug)} className="hover:text-ink-mid transition-colors">
          ← Back to studio website
        </Link>
        <Link href={studioPath(tenantSlug, "/login")} className="hover:text-ink-mid transition-colors">
          Studio staff login
        </Link>
      </div>
    </div>
  );
}
