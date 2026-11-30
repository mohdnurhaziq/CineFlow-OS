/**
 * Run first, on the freshly seeded database: what the demo team can do, and then the change that
 * lets the rest of the suite keep the team it was written around.
 */
import { db } from "@/lib/db";
import { STARTER_ROLES, parseAccess } from "@/lib/auth/access";
import { TestHarness } from "./test-harness";

const DEMO_STUDIOS: Record<string, string[]> = {
  "lumina-cine": ["sarah@luminacine.com", "marcus@luminacine.com", "liam@luminacine.com"],
  "apex-media": ["aisyah@apexmedia.com", "kevin@apexmedia.com"],
};

export async function runDemoTeamTests(harness: TestHarness) {
  harness.setSuite("Setup", "Demo team");

  await harness.test("T00-DEMO-01: the demo team has the same limited access as a new studio's", async () => {
    for (const [slug, emails] of Object.entries(DEMO_STUDIOS)) {
      const studio = await db.tenant.findUniqueOrThrow({ where: { slug } });
      const roles = await db.teamRole.findMany({ where: { tenantId: studio.id }, orderBy: { sortOrder: "asc" } });
      harness.assertDeepEqual(roles.map((r) => r.name), STARTER_ROLES.map((r) => r.name), `${slug} has the built-in roles`);
      const team = await db.user.findMany({ where: { tenantId: studio.id, email: { in: emails } }, include: { teamRole: true } });
      harness.assertEqual(team.length, emails.length, `${slug} has its demo team`);
      for (const member of team) {
        const want = STARTER_ROLES.find((r) => r.name.toUpperCase() === member.role)!;
        harness.assertEqual(member.teamRole?.name, want.name, `${member.email} is a ${want.name}`);
        harness.assertEqual(JSON.stringify(parseAccess(member.teamRole?.access)), JSON.stringify(want.access), `${member.email} has the built-in ${want.name} access`);
      }
    }
  });
}

/**
 * Most of the suite was written around a demo team that can do most things: accounts from before
 * team roles, which keep every area. Real studios still have such accounts, so removing the seeded
 * roles puts the team back in that state; the studio then gets its roles the way an upgrade would.
 */
export async function demoTeamAsOlderAccounts() {
  await db.teamRole.deleteMany({ where: { tenant: { slug: { in: Object.keys(DEMO_STUDIOS) } } } });
}
