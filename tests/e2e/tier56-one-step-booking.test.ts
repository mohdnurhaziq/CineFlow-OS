/**
 * Tier 56: the booking form's one button creates the account (or signs in), then books, then goes on.
 */
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TestHarness } from "./test-harness";
import { asPage, provideReactGlobal } from "./react-tree";

const read = (p: string) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");

export async function runTier56OneStepBookingTests(harness: TestHarness) {
  harness.setSuite("Tier 56", "One-step booking");
  const { missingBookingFields, confirmBooking } = await import("@/lib/bookings/confirm-booking");
  const { signInErrorMessage } = await import("@/lib/auth/sign-in-messages");
  type Deps = Parameters<typeof confirmBooking>[0];
  type Input = Parameters<typeof confirmBooking>[1];

  await provideReactGlobal();
  const Dialog = await import("@radix-ui/react-dialog");
  const { BookingIntakeContent } = await import("@/components/booking/booking-intake-modal");
  const drawForm = async (clientAccount: { name: string; email: string; phone: string } | null) =>
    renderToStaticMarkup(
      await asPage(
        createElement(
          Dialog.Root,
          { open: true },
          createElement(BookingIntakeContent, {
            onClose: () => {},
            tenantId: "t",
            tenantSlug: "lumina-cine",
            currency: "MYR",
            slot: { id: "s", startTime: "01:00 PM", endTime: "03:00 PM", date: "2026-12-01", price: 0, depositRequired: 0, category: "commercial" },
            sessionId: "x",
            clientAccount,
            packages: [
              { id: "p1", name: "Brand Hero", category: "commercial", price: 6500, depositPrice: 3250, description: "", deliverables: "" },
              { id: "p2", name: "Short Edit", category: "commercial", price: 1200, depositPrice: 600, description: "", deliverables: "" },
            ] as never,
            categoryName: "Commercial",
            onBookingConfirmed: () => {},
            draft: {
              details: { name: "", email: "", phone: "", password: "" }, setDetails: () => {},
              entryMode: "register", setEntryMode: () => {},
              creativeBrief: "", setCreativeBrief: () => {},
              paymentMethod: "CARD", setPaymentMethod: () => {},
              packageId: null, setPackageId: () => {},
              pendingHandoff: undefined, setPendingHandoff: () => {},
            },
          }),
        ),
        "/lumina-cine/book",
      ),
    );

  const typed = { name: "Nur Aina", email: "aina@example.com", phone: "+60 12-345 6789", password: "a-good-password" };
  const account = { name: "Elena Rostova", email: "elena@example.com", phone: "+1 555 876 5432" };

  /** Fake server calls that record their order and what booking was given. */
  function fakes(over: Partial<Record<"register" | "login" | "book" | "contact" | "join", unknown>> = {}) {
    const calls: string[] = [];
    let booked: unknown = null;
    const deps: Deps = {
      register: async () => {
        calls.push("register");
        return (over.register ?? { success: true, user: { name: typed.name, email: typed.email, phone: typed.phone } }) as never;
      },
      login: async () => {
        calls.push("login");
        return (over.login ?? { success: true, user: { ...account, role: "CLIENT" } }) as never;
      },
      logout: async () => {
        calls.push("logout");
      },
      join: async () => {
        calls.push("join");
        return (over.join ?? { success: true, name: account.name }) as never;
      },
      contact: async () => {
        calls.push("contact");
        return ("contact" in over ? over.contact : account) as never;
      },
      book: async (i) => {
        calls.push("book");
        booked = i;
        return (over.book ?? { success: true, bookingId: "b1", trackingCode: "BK-1", invoiceId: "inv1", status: "PENDING" }) as never;
      },
    };
    return { deps, calls, booked: () => booked };
  }
  const input = (over: Partial<Input> = {}): Input => ({
    mode: "register",
    details: typed,
    account: null,
    paymentMethod: "CASH",
    tenantSlug: "lumina-cine",
    ...over,
  });

  await harness.test("T56-MISSING-01: what's missing is named, field by field, in the form's order", async () => {
    const empty = { name: "", email: "x", phone: "1", password: "short" };
    harness.assertDeepEqual(
      missingBookingFields("register", empty, false),
      [
        { field: "package", message: "Please choose a package." },
        { field: "name", message: "Please enter your full name." },
        { field: "email", message: "Please enter a valid email address." },
        { field: "phone", message: "Please enter a valid mobile number." },
        { field: "password", message: "Password must be at least 8 characters." },
      ],
      "Creating an account: everything, package first",
    );
    harness.assertDeepEqual(
      missingBookingFields("signIn", { name: "", email: "", phone: "", password: "" }, true),
      [
        { field: "email", message: "Please enter a valid email address." },
        { field: "password", message: "Please enter your password." },
      ],
      "Signing in: email and password only",
    );
    harness.assertDeepEqual(missingBookingFields("signedIn", empty, false), [{ field: "package", message: "Please choose a package." }], "Signed in: the package only");
    harness.assertDeepEqual(missingBookingFields("register", typed, true), [], "Complete: nothing");
    harness.assertDeepEqual(missingBookingFields("register", { ...typed, password: "x".repeat(73) }, true), [{ field: "password", message: "Password cannot exceed 72 characters." }], "The sign-up limit on length");
    harness.assertDeepEqual(missingBookingFields("signedIn", { ...typed, phone: "12" }, true, true), [{ field: "phone", message: "Please enter a valid mobile number." }], "Signed in to an account with no phone: the phone");
    harness.assertDeepEqual(missingBookingFields("signedIn", { ...typed, phone: "12" }, true), [], "…not when the account has one");
  });

  await harness.test("T56-FLOW-01: a new email paying by card: account, then booking, then the payment page", async () => {
    const f = fakes({ book: { success: true, bookingId: "b1", trackingCode: "BK-1", invoiceId: "inv1", status: "PENDING", paymentUrl: "https://pay.example/x" } });
    harness.assertDeepEqual(await confirmBooking(f.deps, input({ paymentMethod: "CARD" })), { kind: "redirect", url: "https://pay.example/x" }, "To the payment page");
    harness.assertDeepEqual(f.calls, ["register", "book"], "Account first, then the booking");
    harness.assertDeepEqual(f.booked(), { clientName: typed.name, clientEmail: typed.email, clientPhone: typed.phone }, "Booked with what they typed");
  });

  await harness.test("T56-FLOW-02: signing in within the form", async () => {
    const ok = fakes();
    const res = await confirmBooking(ok.deps, input({ mode: "signIn", paymentMethod: "QR_CODE" }));
    harness.assertDeepEqual(res, { kind: "confirmed", trackingCode: "BK-1", paid: false, invoiceId: "inv1", passwordLinkSent: false, signedInNow: true }, "Booked and confirmed");
    harness.assertDeepEqual(ok.calls, ["login", "contact", "book"], "Sign in, read the account's details, then book");
    harness.assertDeepEqual(ok.booked(), { clientName: account.name, clientEmail: account.email, clientPhone: account.phone }, "With the account's details");

    const staff = fakes({ login: { success: true, user: { ...account, role: "STUDIO_OWNER" } } });
    harness.assertDeepEqual(await confirmBooking(staff.deps, input({ mode: "signIn" })), { kind: "error", message: "That is a studio staff account. Please use Studio Login instead." }, "A team account is turned away");
    harness.assertDeepEqual(staff.calls, ["login", "logout"], "…signed out again, nothing booked");

    const wrong = fakes({ login: { success: false, error: "INVALID_CREDENTIALS" } });
    harness.assertDeepEqual(await confirmBooking(wrong.deps, input({ mode: "signIn" })), { kind: "error", message: "Invalid email or password." }, "A wrong password");
    harness.assertDeepEqual(wrong.calls, ["login"], "…nothing booked");
  });

  await harness.test("T56-FLOW-03: an email that already has a password: sign in to book", async () => {
    const f = fakes({ register: { success: false, error: "EMAIL_EXISTS", message: "An account with this email already exists. Please sign in instead." } });
    harness.assertDeepEqual(
      await confirmBooking(f.deps, input()),
      { kind: "signIn", email: typed.email, message: "You already have an account with this email. Enter its password to book." },
      "The form switches to signing in",
    );
    harness.assertDeepEqual(f.calls, ["register"], "Nothing booked");
  });

  await harness.test("T56-FLOW-04: an account with no password yet: booked anyway, with the link emailed", async () => {
    const check = { success: false, error: "CHECK_EMAIL", message: "This email already has an account with us. We've emailed you a link to set your password." };
    const f = fakes({ register: check });
    harness.assertDeepEqual(await confirmBooking(f.deps, input()), { kind: "confirmed", trackingCode: "BK-1", paid: false, invoiceId: "inv1", passwordLinkSent: true, signedInNow: false }, "Booked; the link is mentioned");
    harness.assertDeepEqual(f.booked(), { clientName: typed.name, clientEmail: typed.email, clientPhone: typed.phone }, "With what they typed");
    const failed = fakes({ register: check, book: { success: false, error: "This slot was just taken" } });
    harness.assertDeepEqual(await confirmBooking(failed.deps, input()), { kind: "bookingFailed", message: "This slot was just taken", signedIn: false }, "If that booking fails: not signed in");
  });

  await harness.test("T56-FLOW-05: the account is made but the booking fails: they stay signed in", async () => {
    const f = fakes({ book: { success: false, error: "This slot was just taken" } });
    harness.assertDeepEqual(await confirmBooking(f.deps, input()), { kind: "bookingFailed", message: "This slot was just taken", signedIn: true }, "Signed in, choices kept");
    const bad = fakes({ register: { success: false, error: "INVALID_INPUT", message: "Please enter a valid mobile number." } });
    harness.assertDeepEqual(await confirmBooking(bad.deps, input()), { kind: "error", message: "Please enter a valid mobile number." }, "Sign-up refused: its message");
    harness.assertDeepEqual(bad.calls, ["register"], "…nothing booked");
    const noMessage = fakes({ book: { success: false } });
    const res = await confirmBooking(noMessage.deps, input());
    harness.assert(res.kind === "bookingFailed" && res.message.length > 0, "A failure with no message still says something", JSON.stringify(res));
  });

  await harness.test("T56-FLOW-06: already signed in: straight to the booking", async () => {
    const f = fakes();
    await confirmBooking(f.deps, input({ mode: "signedIn", account }));
    harness.assertDeepEqual(f.calls, ["book"], "No sign-up or sign-in");
    harness.assertDeepEqual(f.booked(), { clientName: account.name, clientEmail: account.email, clientPhone: account.phone }, "With the account's details");
    const paid = fakes({ book: { success: true, bookingId: "b1", trackingCode: "BK-1", invoiceId: "inv1", status: "PAID" } });
    const res = await confirmBooking(paid.deps, input({ mode: "signedIn", account }));
    harness.assert(res.kind === "confirmed" && res.paid, "Paid already: confirmed as paid");
  });

  await harness.test("T56-FLOW-07: an account with no phone gives one before booking", async () => {
    const f = fakes({ contact: { ...account, phone: "" } });
    harness.assertDeepEqual(await confirmBooking(f.deps, input({ mode: "signIn" })), { kind: "needPhone", message: "Add a mobile number so the studio can reach you, then confirm." }, "After signing in: asked for a phone");
    harness.assertDeepEqual(f.calls, ["login", "contact"], "…nothing booked yet");
    const signed = fakes();
    await confirmBooking(signed.deps, input({ mode: "signedIn", account: { ...account, phone: "" }, details: { ...typed, phone: "+60 11-222 3333" } }));
    harness.assertDeepEqual(signed.booked(), { clientName: account.name, clientEmail: account.email, clientPhone: "+60 11-222 3333" }, "Signed in, no phone on the account: the one typed");
    harness.assert(read("lib/actions/booking-contact.ts").startsWith('"use server"') && read("lib/actions/booking-contact.ts").includes("getSessionClient("), "The details come from the signed-in account, on the server");
  });

  await harness.test("T56-NEXT-01: on a studio's own address, the sign-in carry-over waits for the booking", async () => {
    const withCode = (method: Input["paymentMethod"], book?: unknown) =>
      fakes({ register: { success: true, user: { name: typed.name, email: typed.email }, handoffCode: "hc1" }, ...(book ? { book } : {}) });
    const card = withCode("CARD", { success: true, bookingId: "b1", trackingCode: "BK-1", invoiceId: "inv1", status: "PENDING", paymentUrl: "https://pay.example/x" });
    harness.assertDeepEqual(await confirmBooking(card.deps, input({ paymentMethod: "CARD" })), { kind: "handoff", code: "hc1", path: "/lumina-cine/checkout?invoiceId=inv1" }, "Card: to this site's payment page, not the gateway");
    harness.assertDeepEqual(card.calls, ["register", "book"], "Booked before going");
    harness.assertDeepEqual(await confirmBooking(withCode("QR_CODE").deps, input({ paymentMethod: "QR_CODE" })), { kind: "handoff", code: "hc1", path: "/lumina-cine/checkout?invoiceId=inv1" }, "QR: to upload the slip");
    harness.assertDeepEqual(await confirmBooking(withCode("CASH").deps, input({ paymentMethod: "CASH" })), { kind: "handoff", code: "hc1", path: "/lumina-cine/account/bookings/b1" }, "Cash: to the booking");
    const noInvoice = withCode("CARD", { success: true, bookingId: "b1", trackingCode: "BK-1", status: "PENDING" });
    harness.assertDeepEqual(await confirmBooking(noInvoice.deps, input({ paymentMethod: "CARD" })), { kind: "handoff", code: "hc1", path: "/lumina-cine/account/bookings/b1" }, "No invoice: to the booking");
    const login = fakes({ login: { success: true, user: { ...account, role: "CLIENT" }, handoffCode: "hc2" } });
    harness.assertDeepEqual(await confirmBooking(login.deps, input({ mode: "signIn" })), { kind: "handoff", code: "hc2", path: "/lumina-cine/account/bookings/b1" }, "Signing in carries over too");
  });

  await harness.test("T56-MSG-01: one set of sign-in messages", async () => {
    harness.assertEqual(signInErrorMessage("RATE_LIMITED"), "Too many attempts. Please wait a few minutes and try again.", "Too many tries");
    harness.assertEqual(signInErrorMessage("TENANT_MISMATCH"), "This account belongs to a different studio.", "Another studio");
    harness.assertEqual(signInErrorMessage("INVALID_CREDENTIALS"), "Invalid email or password.", "Wrong password");
    harness.assertEqual(signInErrorMessage("ACCOUNT_REMOVED"), "This account was removed by the studio.", "Removed");
    harness.assertEqual(signInErrorMessage(undefined), "Sign-in is temporarily unavailable. Please retry.", "Anything else");
    const panel = read("components/auth/client-auth-panel.tsx");
    harness.assert(panel.includes("signInErrorMessage(") && !panel.includes('"Invalid email or password."'), "The sign-in panel uses them");
  });

  await harness.test("T56-FORM-01: one form: package, your details with a password, payment, then notes", async () => {
    const html = await drawForm(null);
    const words = html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ");
    const at = (w: string) => words.indexOf(w);
    harness.assert(at("Your package") > -1 && at("Your package") < at("Your details") && at("Your details") < at("Payment") && at("Payment") < at("Notes for the studio (optional)"), "Package, details, payment, notes", words.slice(0, 600));
    harness.assert(words.includes("Your password lets you see your booking, photos and invoices later."), "Says what the password is for");
    harness.assert(words.includes("Already a client? Sign in"), "Returning clients can sign in here");
    for (const gone of ["Create account & continue", "Continue with Google"]) harness.assert(!words.includes(gone), `No "${gone}"`);
    harness.assert(!html.includes('role="tablist"'), "No account tabs");
    for (const label of ["Full name", "Email address", "Mobile number (WhatsApp)", "Password"]) harness.assert(words.includes(label), `A "${label}" field`);
    // Every field has a label: a <label for> pointing at it, or a <label> around it.
    const unlabelled = [...html.matchAll(/<(input|textarea)\b[^>]*>/g)].map((m) => m[0]).filter((tag) => {
      const id = tag.match(/ id="([^"]+)"/)?.[1];
      if (id && html.includes(`for="${id}"`)) return false;
      const before = html.slice(0, html.indexOf(tag));
      return before.lastIndexOf("<label") <= before.lastIndexOf("</label>");
    });
    harness.assertDeepEqual(unlabelled, [], "Every field is labelled");
    const confirm = [...html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)].filter((m) => m[2]!.replace(/<[^>]+>/g, "").trim() === "Confirm booking");
    harness.assertEqual(confirm.length, 1, "One Confirm booking button");
    harness.assert(!/\sdisabled(=|\s|$)/.test(confirm[0]?.[1] ?? ""), "It can be pressed (no disabled attribute; a class like disabled:opacity-50 is fine)");
  });

  await harness.test("T56-FORM-02: the deposit and Confirm booking stay in view", async () => {
    const html = await drawForm(null);
    const footer = html.indexOf("data-booking-footer");
    const scroller = html.indexOf("data-booking-scroll");
    harness.assert(scroller > -1 && footer > scroller, "A footer after the scrolling area");
    const inFooter = html.slice(footer);
    harness.assert(inFooter.includes("Deposit due now") && inFooter.includes("Confirm booking"), "…holding the deposit and the button");
    harness.assert(!html.slice(scroller, footer).includes("Confirm booking"), "Not inside the scrolling area");
  });

  await harness.test("T56-FORM-03: signed in: 'Booking as', no password; a phone only if the account has none", async () => {
    const words = (await drawForm(account)).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    harness.assert(words.includes("Booking as") && words.includes(account.name) && words.includes("Not you?"), "Booking as the account");
    harness.assert(!words.includes("Password") && !words.includes("Mobile number (WhatsApp)"), "No password, no phone");
    const noPhone = (await drawForm({ ...account, phone: "" })).replace(/<[^>]+>/g, " ");
    harness.assert(noPhone.includes("Mobile number (WhatsApp)") && !noPhone.includes("Password"), "No phone on the account: asks for one");
  });

  await harness.test("T56-REVIEW-01: a CineFlow sign-in with no account at this studio joins it, then books", async () => {
    const f = fakes({ login: { success: false, error: "NO_ACCOUNT_HERE" }, join: { success: true, name: account.name, handoffCode: "hc9" } });
    harness.assertDeepEqual(await confirmBooking(f.deps, input({ mode: "signIn" })), { kind: "handoff", code: "hc9", path: "/lumina-cine/account/bookings/b1" }, "Joined, booked, carried over");
    harness.assertDeepEqual(f.calls, ["login", "join", "contact", "book"], "Sign in, join this studio, read details, book");
    const refused = fakes({ login: { success: false, error: "NO_ACCOUNT_HERE" }, join: { success: false, message: "Please sign in first." } });
    harness.assertDeepEqual(await confirmBooking(refused.deps, input({ mode: "signIn" })), { kind: "error", message: "Please sign in first." }, "Joining refused: its message");
  });

  await harness.test("T56-REVIEW-02: signing in during this confirm is reported, and its carry-over is never dropped", async () => {
    const already = await confirmBooking(fakes().deps, input({ mode: "signedIn", account }));
    harness.assert(already.kind === "confirmed" && already.signedInNow === false, "Already signed in: nothing new to show", JSON.stringify(already));
    const fresh = await confirmBooking(fakes().deps, input());
    harness.assert(fresh.kind === "confirmed" && fresh.signedInNow === true, "Signed up just now: the page should show it", JSON.stringify(fresh));

    const failed = fakes({ register: { success: true, user: { name: typed.name, email: typed.email }, handoffCode: "hc3" }, book: { success: false, error: "This slot was just taken" } });
    harness.assertDeepEqual(await confirmBooking(failed.deps, input()), { kind: "bookingFailed", message: "This slot was just taken", signedIn: true, handoffCode: "hc3" }, "A failed booking keeps the code");
    const phone = fakes({ login: { success: true, user: { ...account, role: "CLIENT" }, handoffCode: "hc4" }, contact: { ...account, phone: "" } });
    harness.assertDeepEqual(await confirmBooking(phone.deps, input({ mode: "signIn" })), { kind: "needPhone", message: "Add a mobile number so the studio can reach you, then confirm.", handoffCode: "hc4" }, "So does asking for a phone");
    const next = fakes();
    harness.assertDeepEqual(await confirmBooking(next.deps, input({ mode: "signedIn", account, handoffCode: "hc3" })), { kind: "handoff", code: "hc3", path: "/lumina-cine/account/bookings/b1" }, "…and the next confirm uses it");
  });

  await harness.test("T56-REVIEW-03: a booking refusal shows its words, not its code", async () => {
    const { toBookResult } = await import("@/lib/bookings/confirm-booking");
    harness.assertDeepEqual(toBookResult({ success: false, error: "BOOKINGS_CLOSED", message: "This studio isn't taking bookings right now." }), { success: false, error: "This studio isn't taking bookings right now." }, "The message, not BOOKINGS_CLOSED");
    harness.assertDeepEqual(toBookResult({ success: false, error: "This slot was just taken" }), { success: false, error: "This slot was just taken" }, "An error that is already words");
    harness.assertDeepEqual(toBookResult({ success: true, bookingId: "b1" }), { success: false, error: undefined }, "Success without a reference is not a booking");
    harness.assertDeepEqual(
      toBookResult({ success: true, bookingId: "b1", trackingCode: "BK-1", invoiceId: "i", status: "PENDING" }),
      { success: true, bookingId: "b1", trackingCode: "BK-1", invoiceId: "i", status: "PENDING", paymentUrl: undefined },
      "A booking",
    );
  });

  await harness.test("T56-REVIEW-04: what was typed survives closing the form; leaving the page locks the button", async () => {
    const modal = read("components/booking/booking-intake-modal.tsx");
    const wrapper = modal.slice(modal.indexOf("export function BookingIntakeModal"), modal.indexOf("export function BookingIntakeContent"));
    const content = modal.slice(modal.indexOf("export function BookingIntakeContent"));
    for (const kept of ["details", "entryMode", "creativeBrief", "paymentMethod", "packageId"])
      harness.assert(wrapper.includes("const [" + kept + ", set") && !content.includes("const [" + kept + ", set"), kept + " is kept by the part that stays while the form is closed");
    harness.assert(content.includes("const [confirmedCode, set"), "The confirmation still belongs to the open form");
    harness.assert(/setLeaving\(true\)/.test(content) && /disabled=\{isPending \|\| leaving\}/.test(content), "After sending the browser on, Confirm stays off");
    harness.assert(/case "confirmed":[\s\S]*?if \(result\.signedInNow\) router\.refresh\(\)/.test(content), "A new sign-in shows on the page after booking");
    harness.assert(content.includes("join: () => continueAsClient(tenantSlug)"), "Joining uses the existing step");
  });
}
