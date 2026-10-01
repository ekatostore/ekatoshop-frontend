import "@testing-library/jest-dom/vitest";

import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// Testing Library only auto-cleans when Vitest globals are on (they're off
// here), so unmount every render after each test - otherwise components pile
// up in the DOM and later tests find the earlier ones.
afterEach(() => {
  cleanup();
});
