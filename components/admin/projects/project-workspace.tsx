"use client";

import { buttonVariants } from "@/components/ui/button";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarDays, ExternalLink, Film, Frame, ImagePlus, Layers, Loader2, Receipt, Trash2, Heart, MessageSquare } from "lucide-react";
import { toast } from "sonner";
import {
  createCallSheet,
  deleteCallSheet,
  deleteDeliverableItem,
  cancelEquipmentReservation,
  notifyClientPhotosReady,
  updateProjectKind,
  updateProjectStatus,
} from "@/lib/actions/admin-projects";
import { createEquipmentReservation } from "@/lib/actions/gear";
import { JobHeader, type JobBooking, type JobPayment } from "./job-header";
import { PhotoUploader } from "./photo-uploader";
import { DeliverPanel } from "./deliver-panel";
import { formatMoney } from "@/lib/money";
import { invoiceStatusLabel, milestoneLabel, reservationStatusLabel } from "@/lib/labels";
import { formatSlotDate, studioDateKey } from "@/lib/slot-time";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { ShotListHud, type ShotItemData } from "@/components/logistics/shot-list-hud";
import { AdminBreadcrumb } from "@/components/admin/admin-breadcrumb";
import { studioPath } from "@/lib/domain-name";

interface ProjectWorkspaceProps {
  tenantId: string;
  tenantSlug: string;
  currency: string;
  gear: Array<{ id: string; name: string; sku: string }>;
  project: {
    id: string;
    title: string;
    projectNumber: string;
    status: string;
    /** SESSION: files + payments only. PRODUCTION: also shoot days, shot list and gear. */
    kind: string;
    isFinalBalancePaid: boolean;
    /** Full-resolution files open to the client: paid, or the studio releases them before payment. */
    filesReleased: boolean;
    client: { name: string; email: string; phone: string | null };
    callSheets: Array<{ id: string; title: string; shootDate: string; generalCallTime: string; locationName: string }>;
    reservations: Array<{ id: string; itemName: string; sku: string; startDate: string; endDate: string; status: string }>;
    galleries: Array<{
      id: string;
      title: string;
      items: Array<{
        id: string;
        title: string;
        itemType: string;
        previewUrl: string;
        fileSize: string | null;
        isClientFav?: boolean;
        clientNotes?: string | null;
      }>;
    }>;
    shotItems: ShotItemData[];
  };
  /** Budget and invoices: only with Invoices access (left out on the server otherwise). */
  money: {
    budget: number;
    invoices: Array<{ id: string; invoiceNumber: string; milestoneType: string; amount: number; status: string }>;
  } | null;
  /** The booking this project came from, if any. */
  booking: JobBooking | null;
  /** The header's payment line: only with Invoices access. */
  payment: JobPayment | null;
  /** Galleries OWN (their own project) or MANAGE: upload and remove files, tell the client, change the stage. */
  canEditGallery: boolean;
  /** Galleries MANAGE: change the project type. */
  canChangeKind: boolean;
  /** Production MANAGE: add and delete shoot days, edit the shot list, reserve and release gear. */
  canManageProduction: boolean;
  /** Print orders MANAGE: order framed prints for the client. */
  canOrderPrints: boolean;
}

const field =
  "w-full px-3 py-2 rounded-lg bg-raised border border-line-strong text-sm text-ink placeholder-ink-muted focus:outline-none focus:border-amber-500";
const small = "text-xs text-ink-muted";
const primary = buttonVariants();
const day = (iso: string) => formatSlotDate(iso, { weekday: "short", day: "numeric", month: "short", year: "numeric" });

function Section({
  icon: Icon,
  title,
  children,
  aside,
  id,
}: {
  icon: typeof Film;
  title: string;
  children: React.ReactNode;
  aside?: React.ReactNode;
  id?: string;
}) {
  return (
    <section id={id} className="rounded-2xl border border-line bg-sunken p-5 space-y-4 scroll-mt-44">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-bold text-ink flex items-center gap-2">
          <Icon className="size-4 text-ink-amber-400" /> {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** One project's working page: stage, shoot days, gear, files for the client, and payments. */
export function ProjectWorkspace({
  tenantId,
  tenantSlug,
  currency,
  gear,
  project,
  money,
  booking,
  payment,
  canEditGallery,
  canChangeKind,
  canManageProduction,
  canOrderPrints,
}: ProjectWorkspaceProps) {
  const router = useRouter();
  const { confirm, confirmDialog } = useConfirm();
  const [pending, start] = useTransition();

  const run = (fn: () => Promise<{ success: boolean; message?: string }>, done: string, after?: () => void) =>
    start(async () => {
      const res = await fn();
      if (!res.success) {
        toast.error(res.message ?? "Something went wrong.");
        return;
      }
      toast.success(done);
      after?.();
      router.refresh();
    });

  // ---- Call sheet form
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheet, setSheet] = useState({ title: "", shootDate: "", generalCallTime: "07:00 AM", locationName: "", locationAddress: "", locationPinUrl: "", hospitalName: "", hospitalAddress: "", notes: "" });
  const [crewText, setCrewText] = useState("");
  const crew = crewText
    .split("\n")
    .map((line) => line.split(",").map((p) => p.trim()))
    .filter((parts) => parts[0])
    .map(([name, role = "", callTime = "", phone = ""]) => ({ name: name!, role, callTime, phone }));

  // ---- Gear form
  const [gearForm, setGearForm] = useState({ itemId: "", startDate: "", endDate: "" });

  const fileCount = project.galleries.reduce((n, g) => n + g.items.length, 0);
  const isSession = project.kind === "SESSION";
  // Albums with photos, one per name (older uploads could create the same album twice).
  const albums = Object.values(
    project.galleries.reduce<Record<string, (typeof project.galleries)[number]>>((acc, g) => {
      if (!g.items.length) return acc;
      acc[g.title] = acc[g.title] ? { ...acc[g.title]!, items: [...acc[g.title]!.items, ...g.items] } : g;
      return acc;
    }, {})
  );
  // Without a booking, the header shows the next planned shoot day (or the last one, once all have passed).
  const todayKey = studioDateKey();
  const nextSheet = project.callSheets.find((c) => c.shootDate.slice(0, 10) >= todayKey) ?? project.callSheets.at(-1);
  const nextShootDay = nextSheet ? { date: nextSheet.shootDate, time: nextSheet.generalCallTime } : null;

  // ---- Tell the client the gallery is ready (once every batch is uploaded)
  const notifyPhotosReady = async () => {
    const ok = await confirm({
      title: `Tell ${project.client.name} their photos are ready?`,
      message: project.filesReleased
        ? `They'll get an email with a link to download all ${fileCount} file${fileCount === 1 ? "" : "s"}${project.isFinalBalancePaid ? "" : ", and a reminder that the balance is due"}.`
        : `They'll get an email with a link to view the ${fileCount} watermarked preview${fileCount === 1 ? "" : "s"} and pay the balance to unlock full resolution.`,
      confirmLabel: "Send",
    });
    if (!ok) return;
    start(async () => {
      const res = await notifyClientPhotosReady({ tenantId, projectId: project.id });
      if (!res.success) {
        toast.error(res.message);
        return;
      }
      const whatsapp = res.whatsappUrl
        ? { action: { label: "Send on WhatsApp", onClick: () => window.open(res.whatsappUrl, "_blank", "noopener") } }
        : {};
      if (res.emailDelivery === "SENT") toast.success(`Emailed ${project.client.email}.`, whatsapp);
      else if (res.emailDelivery === "SKIPPED") toast.warning("Email isn't set up for this studio, so nothing was emailed.", whatsapp);
      else toast.error("The email couldn't be sent. Try again, or message the client on WhatsApp.", whatsapp);
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <AdminBreadcrumb
          items={[
            { label: "Production" },
            { label: "Galleries", href: studioPath(tenantSlug, "/admin/projects") },
            { label: project.title },
          ]}
        />
        <JobHeader
          tenantSlug={tenantSlug}
          title={project.title}
          projectNumber={project.projectNumber}
          status={project.status}
          isSession={isSession}
          client={project.client}
          booking={booking}
          plannedShoot={nextShootDay}
          payment={payment}
          pending={pending}
          canChangeStage={canEditGallery}
          onStageChange={(status) => run(() => updateProjectStatus({ tenantId, projectId: project.id, status }), "Stage updated.")}
        />
      </div>

      {/* Planning tools: productions only. A session hides them; nothing is deleted. */}
      {!isSession && (
        <>
          {/* Shoot days */}
          <Section
            icon={CalendarDays}
            title="Shoot days"
            aside={
              canManageProduction &&
              !sheetOpen && (
                <button type="button" className={primary} onClick={() => setSheetOpen(true)}>
                  Add shoot day
                </button>
              )
            }
          >
            {project.callSheets.length === 0 && !sheetOpen && (
              <p className={small}>{canManageProduction ? "No shoot days yet. Add one to share a call sheet with the crew." : "No shoot days yet."}</p>
            )}
            <ul className="divide-y divide-line">
              {project.callSheets.map((c) => (
                <li key={c.id} className="py-2.5 flex flex-wrap items-center justify-between gap-3 text-sm">
                  <div>
                    <div className="text-ink font-medium">{c.title}</div>
                    <div className="text-xs text-ink-muted">
                      {day(c.shootDate)} · call {c.generalCallTime} · {c.locationName}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link href={studioPath(tenantSlug, `/set-hud/${c.id}`)} className="inline-flex items-center gap-1 text-xs text-ink-amber-400 hover:underline">
                      Call sheet <ExternalLink className="size-3" />
                    </Link>
                    {canManageProduction && (
                    <button
                      type="button"
                      aria-label={`Delete ${c.title}`}
                      className="p-1.5 rounded-lg text-ink-muted hover:text-ink-red-400 hover:bg-red-500/10"
                      onClick={async () => {
                        if (!(await confirm({ title: `Delete "${c.title}"?`, message: "The call sheet link stops working.", confirmLabel: "Delete" }))) return;
                        run(() => deleteCallSheet({ tenantId, callSheetId: c.id }), "Shoot day deleted.");
                      }}
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            {canManageProduction && sheetOpen && (
              <form
                className="space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  run(
                    () => createCallSheet({ tenantId, projectId: project.id, ...sheet, crew }),
                    "Shoot day added.",
                    () => {
                      setSheetOpen(false);
                      setSheet({ title: "", shootDate: "", generalCallTime: "07:00 AM", locationName: "", locationAddress: "", locationPinUrl: "", hospitalName: "", hospitalAddress: "", notes: "" });
                      setCrewText("");
                    }
                  );
                }}
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="sm:col-span-3 space-y-1 block">
                    <span className={small}>Title</span>
                    <input required value={sheet.title} onChange={(e) => setSheet({ ...sheet, title: e.target.value })} placeholder="Day 1: Studio portraits" className={field} />
                  </label>
                  <label className="space-y-1 block">
                    <span className={small}>Date</span>
                    <input required type="date" value={sheet.shootDate} onChange={(e) => setSheet({ ...sheet, shootDate: e.target.value })} className={field} />
                  </label>
                  <label className="space-y-1 block">
                    <span className={small}>Crew call time</span>
                    <input required value={sheet.generalCallTime} onChange={(e) => setSheet({ ...sheet, generalCallTime: e.target.value })} className={field} />
                  </label>
                  <label className="space-y-1 block">
                    <span className={small}>Location name</span>
                    <input required value={sheet.locationName} onChange={(e) => setSheet({ ...sheet, locationName: e.target.value })} className={field} />
                  </label>
                  <label className="sm:col-span-2 space-y-1 block">
                    <span className={small}>Address</span>
                    <input required value={sheet.locationAddress} onChange={(e) => setSheet({ ...sheet, locationAddress: e.target.value })} className={field} />
                  </label>
                  <label className="space-y-1 block">
                    <span className={small}>Map link (optional)</span>
                    <input type="url" value={sheet.locationPinUrl} onChange={(e) => setSheet({ ...sheet, locationPinUrl: e.target.value })} placeholder="https://maps.google.com/…" className={field} />
                  </label>
                  <label className="space-y-1 block">
                    <span className={small}>Nearest hospital (optional)</span>
                    <input value={sheet.hospitalName} onChange={(e) => setSheet({ ...sheet, hospitalName: e.target.value })} maxLength={160} className={field} />
                  </label>
                  <label className="sm:col-span-2 space-y-1 block">
                    <span className={small}>Hospital address (optional)</span>
                    <input value={sheet.hospitalAddress} onChange={(e) => setSheet({ ...sheet, hospitalAddress: e.target.value })} maxLength={300} className={field} />
                  </label>
                  <label className="sm:col-span-3 space-y-1 block">
                    <span className={small}>Crew, one per line: name, role, call time, phone</span>
                    <textarea rows={3} value={crewText} onChange={(e) => setCrewText(e.target.value)} placeholder={"Aina, Photographer, 07:00 AM, +60 12-345 6789"} className={`${field} font-mono text-xs`} />
                  </label>
                  <label className="sm:col-span-3 space-y-1 block">
                    <span className={small}>Notes (optional)</span>
                    <textarea rows={2} value={sheet.notes} onChange={(e) => setSheet({ ...sheet, notes: e.target.value })} className={field} />
                  </label>
                </div>
                <div className="flex gap-2">
                  <button type="button" className={buttonVariants({ variant: "secondary" })} onClick={() => setSheetOpen(false)}>
                    Cancel
                  </button>
                  <button type="submit" disabled={pending} className={primary}>
                    {pending && <Loader2 className="size-3.5 animate-spin" />} Save shoot day
                  </button>
                </div>
              </form>
            )}
          </Section>

          {/* Visual Shot List HUD & Planning */}
          <ShotListHud
            initialShots={project.shotItems}
            projectId={project.id}
            tenantSlug={tenantSlug}
            allowManage={canManageProduction}
          />

          {/* Gear */}
          <Section
            icon={Layers}
            title="Gear"
            aside={
              <Link href={studioPath(tenantSlug, "/admin/inventory")} className="inline-flex items-center gap-1 text-xs text-ink-amber-400 hover:underline">
                Fleet &amp; Inspections <ExternalLink className="size-3" />
              </Link>
            }
          >
            {project.reservations.length === 0 && <p className={small}>No gear reserved for this project.</p>}
            <ul className="divide-y divide-line">
              {project.reservations.map((r) => (
                <li key={r.id} className="py-2.5 flex flex-wrap items-center justify-between gap-3 text-sm">
                  <div>
                    <div className="text-ink">
                      {r.itemName} <span className="text-[11px] font-mono text-ink-muted">{r.sku}</span>
                    </div>
                    <div className="text-xs text-ink-muted">
                      {day(r.startDate)} – {day(r.endDate)} · {reservationStatusLabel(r.status)}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Link
                      href={studioPath(tenantSlug, "/admin/inventory")}
                      className="text-xs text-ink-amber-400 hover:underline font-mono text-[11px]"
                    >
                      {r.status === "RESERVED" ? "Check-out →" : r.status === "CHECKED_OUT" ? "Check-in return →" : "View audit →"}
                    </Link>
                    {canManageProduction && r.status === "RESERVED" && (
                      <button
                        type="button"
                        className="text-xs text-ink-muted hover:text-ink-red-400"
                        onClick={() => run(() => cancelEquipmentReservation({ tenantId, reservationId: r.id }), "Gear released.")}
                      >
                        Release
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            {canManageProduction && (
            <form
              className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-end"
              onSubmit={(e) => {
                e.preventDefault();
                run(
                  () =>
                    createEquipmentReservation({
                      tenantId,
                      tenantSlug,
                      projectId: project.id,
                      itemId: gearForm.itemId,
                      startDate: new Date(`${gearForm.startDate}T00:00:00.000Z`).toISOString(),
                      endDate: new Date(`${gearForm.endDate}T23:59:00.000Z`).toISOString(),
                    }) as Promise<{ success: boolean; message?: string }>,
                  "Gear reserved.",
                  () => setGearForm({ itemId: "", startDate: "", endDate: "" })
                );
              }}
            >
              <label className="sm:col-span-2 space-y-1 block">
                <span className={small}>Reserve</span>
                <select required value={gearForm.itemId} onChange={(e) => setGearForm({ ...gearForm, itemId: e.target.value })} className={field}>
                  <option value="">Choose an item…</option>
                  {gear.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name} ({g.sku})
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 block">
                <span className={small}>From</span>
                <input required type="date" value={gearForm.startDate} onChange={(e) => setGearForm({ ...gearForm, startDate: e.target.value })} className={field} />
              </label>
              <label className="space-y-1 block">
                <span className={small}>To</span>
                <input required type="date" min={gearForm.startDate || undefined} value={gearForm.endDate} onChange={(e) => setGearForm({ ...gearForm, endDate: e.target.value })} className={field} />
              </label>
              <div className="sm:col-span-4">
                <button type="submit" disabled={pending} className={primary}>
                  Reserve gear
                </button>
              </div>
            </form>
            )}
          </Section>
        </>
      )}

      {/* Files for the client */}
      <Section
        id="files"
        icon={ImagePlus}
        title={`Photos for ${project.client.name.split(/\s+/)[0]} (${fileCount})`}
        aside={
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {canOrderPrints && (
              <Link href={studioPath(tenantSlug, `/admin/projects/${project.id}/prints`)} className="inline-flex items-center gap-1 text-sm text-ink-amber-400 hover:underline">
                <Frame className="size-3.5" /> Order framed prints for client
              </Link>
            )}
            <Link href={studioPath(tenantSlug, `/vault/${project.id}`)} className="inline-flex items-center gap-1 text-sm text-ink-amber-400 hover:underline">
              See what the client sees <ExternalLink className="size-3.5" />
            </Link>
          </div>
        }
      >
        {canEditGallery && <PhotoUploader projectId={project.id} albums={project.galleries.map((g) => g.title)} />}
        {albums.map((g) => (
          <div key={g.id} className="space-y-2">
            {albums.length > 1 && <div className="text-sm font-semibold text-ink-mid">{g.title}</div>}
            {(
              <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {g.items.map((i) => (
                  <li key={i.id} data-theme-scope="dark" className="relative rounded-lg border border-line overflow-hidden bg-scrim">
                    {/* Floating Client Badges */}
                    {i.isClientFav && (
                      <span className="absolute top-2 left-2 z-10 p-1.5 rounded-md bg-scrim/70 text-ink-red-400" title="The client's favourite">
                        <Heart className="size-3.5 fill-red-500 text-ink-red-500" aria-label="Client favourite" />
                      </span>
                    )}
                    {i.clientNotes && (
                      <span className="absolute top-2 right-2 z-10 p-1.5 rounded-md bg-scrim/70 text-ink-amber-300" title={`Retouch note: ${i.clientNotes}`}>
                        <MessageSquare className="size-3.5" aria-label="Has a retouch note" />
                      </span>
                    )}

                    {i.itemType === "PHOTO" ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={i.previewUrl} alt={i.title} className="aspect-[4/3] w-full object-cover" />
                    ) : (
                      <div className="aspect-[4/3] flex items-center justify-center text-ink-muted">
                        <Film className="size-6" />
                      </div>
                    )}
                    <div className="px-2.5 py-2 flex items-center justify-between gap-1">
                      <span className="text-sm text-ink-mid truncate">{i.title}</span>
                      {canEditGallery && (
                      <button
                        type="button"
                        aria-label={`Remove ${i.title}`}
                        className="p-1 rounded text-ink-muted hover:text-ink-red-400"
                        onClick={async () => {
                          if (!(await confirm({ title: `Remove "${i.title}"?`, message: "The client will no longer see it.", confirmLabel: "Remove" }))) return;
                          run(() => deleteDeliverableItem({ tenantId, itemId: i.id }), "File removed.");
                        }}
                      >
                        <Trash2 className="size-4" />
                      </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}

        <DeliverPanel
          clientName={project.client.name}
          items={project.galleries.flatMap((g) => g.items)}
          filesReleased={project.filesReleased}
          isFinalBalancePaid={project.isFinalBalancePaid}
          status={project.status}
          pending={pending}
          onNotify={canEditGallery ? notifyPhotosReady : undefined}
        />
      </Section>

      {/* Payments: only with Invoices access */}
      {money && (
      <Section icon={Receipt} title="Payments">
        <p className={small}>Budget {formatMoney(currency, money.budget)}</p>
        {money.invoices.length === 0 ? (
          <p className={small}>No invoices yet.</p>
        ) : (
          <ul className="divide-y divide-line">
            {money.invoices.map((inv) => (
              <li key={inv.id} className="py-2 flex items-center justify-between gap-3 text-sm">
                <Link href={studioPath(tenantSlug, `/admin/invoices/${inv.id}`)} className="font-mono text-ink-amber-400 hover:underline">
                  {inv.invoiceNumber}
                </Link>
                <span className="text-xs text-ink-muted">{milestoneLabel(inv.milestoneType)}</span>
                <span className="font-mono text-ink-soft">{formatMoney(currency, inv.amount)}</span>
                <span className="text-xs text-ink-mid">{invoiceStatusLabel(inv.status)}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>
      )}
      {/* Rarely changed, so it lives at the foot of the page. */}
      <div className="flex flex-wrap items-center gap-3 text-sm text-ink-muted border-t border-line pt-5">
        <label htmlFor="project-kind">Project type</label>
        <select
          id="project-kind"
          value={isSession ? "SESSION" : "PRODUCTION"}
          disabled={pending || !canChangeKind}
          onChange={(e) =>
            run(
              () => updateProjectKind({ tenantId, projectId: project.id, kind: e.target.value as "SESSION" | "PRODUCTION" }),
              e.target.value === "SESSION" ? "Now a session: planning tools hidden." : "Now a production: planning tools shown."
            )
          }
          className="min-w-0 max-w-full px-2.5 py-1.5 rounded-lg bg-raised border border-line-strong text-sm text-ink focus:outline-none focus:border-amber-500"
        >
          <option value="SESSION">Session: photos and payments</option>
          <option value="PRODUCTION">Production: adds shoot days, shot list and gear</option>
        </select>
        <span className="text-ink-muted">{project.projectNumber}</span>
      </div>
      {confirmDialog}
    </div>
  );
}
