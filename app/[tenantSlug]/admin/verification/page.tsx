import { PageShell } from "@/components/ui/page";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { resolveInvoiceBooking } from "@/lib/bookings/invoice-booking";
import { AdminVerificationConsole } from "@/components/checkout/admin-verification-console";
import { Metadata } from "next";
import { levelAtLeast } from "@/lib/auth/access";
import { adminPageAccess } from "@/lib/auth/admin-page";
import { NoAccess } from "@/components/admin/no-access";
import { loadPrintOrderPreviews } from "@/lib/prints/order-preview";
import { staffTabName } from "@/lib/auth/tab-name";

interface VerificationPageProps {
  params: Promise<{ tenantSlug: string }>;
}

export async function generateMetadata({ params }: VerificationPageProps): Promise<Metadata> {
  const { tenantSlug } = await params;
  const tenant = await db.tenant.findUnique({
    where: { slug: tenantSlug },
    select: { name: true },
  });

  if (!tenant) return { title: "Verification" };

  return {
    title: `Verification | ${await staffTabName(tenant.name)}`,
    description: "Audit offline QR receipts and cash counter orders to lock slots and unlock project deliverables.",
  };
}

// The approvePayments permission, or Invoices VIEW to see the queue without deciding.
export default async function AdminVerificationPage({ params }: VerificationPageProps) {
  const { tenantSlug } = await params;
  const viewer = await adminPageAccess(tenantSlug);
  if (!viewer || !(viewer.access.ticks.approvePayments || levelAtLeast(viewer.access.areas.invoices, "VIEW"))) {
    return <NoAccess tenantSlug={tenantSlug} />;
  }

  // 1. Resolve Tenant
  const tenant = await db.tenant.findUnique({
    where: { slug: tenantSlug },
    select: {
      id: true,
      name: true,
      slug: true,
      currency: true,
    },
  });

  if (!tenant) notFound();

  // 2. Fetch Pending Invoices
  const pendingInvoices = await db.milestoneInvoice.findMany({
    where: {
      tenantId: tenant.id,
      status: "PENDING_VERIFICATION",
    },
    include: {
      client: { select: { id: true, name: true, email: true, phone: true } },
      project: true,
      booking: true,
    },
    orderBy: { createdAt: "desc" },
  });

  // The framed print order each print invoice pays for, for its "View order" preview.
  const printOrders = await loadPrintOrderPreviews(
    tenant.id,
    pendingInvoices.filter((inv) => inv.milestoneType === "PRINT_FRAME_ORDER").map((inv) => inv.id)
  );

  // 3. The booking each deposit invoice pays for (explicit link; resolved for older invoices)
  const enrichedPending = await Promise.all(
    pendingInvoices.map(async (inv) => {
      const linked = inv.booking ?? (inv.milestoneType === "BOOKING_DEPOSIT" ? await resolveInvoiceBooking(db, inv) : null);
      const slot = linked?.slotId ? await db.bookingSlot.findUnique({ where: { id: linked.slotId } }) : null;
      const { booking: _omit, ...rest } = inv;
      return {
        ...rest,
        printOrder: printOrders.get(inv.id) ?? null,
        booking: linked
          ? {
              id: linked.id,
              trackingCode: linked.trackingCode,
              category: linked.category,
              targetDate: linked.targetDate,
              slot: slot ? { date: slot.date.toISOString(), startTime: slot.startTime, endTime: slot.endTime } : null,
            }
          : null,
      };
    })
  );

  // 4. Fetch Settlement History (PAID, REJECTED, VOID)
  const historyInvoices = await db.milestoneInvoice.findMany({
    where: {
      tenantId: tenant.id,
      status: { in: ["PAID", "REJECTED", "VOID"] },
    },
    include: {
      client: { select: { id: true, name: true, email: true, phone: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  const categories = await db.campaignCategory.findMany({ where: { tenantId: tenant.id }, select: { slug: true, name: true } });

  return (
    <PageShell>
    <AdminVerificationConsole
      tenant={tenant}
      verifierName={viewer.user.name ?? "Studio staff"}
      canApprovePayments={viewer.access.ticks.approvePayments}
      categoryNames={Object.fromEntries(categories.map((c) => [c.slug, c.name]))}
      pendingInvoices={enrichedPending}
      historyInvoices={historyInvoices}
    />
    </PageShell>
  );
}
