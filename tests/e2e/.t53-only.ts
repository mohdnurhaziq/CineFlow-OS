import { TestHarness } from "./test-harness";
import { runTier53ThemeTests } from "./tier53-theme.test";
const h = new TestHarness();
await runTier53ThemeTests(h);
await h.runTeardown();
h.printSummary();
process.exit(h.summary().exitCode);
