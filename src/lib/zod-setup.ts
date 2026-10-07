import { z } from "zod";

/**
 * Zod 4 probes `new Function("")` to decide whether to compile fast validators. Under our
 * Content Security Policy (no 'unsafe-eval') that probe is refused - harmless, but every
 * page logs a CSP violation. jitless skips the probe; validation of our small forms is
 * just as fast in practice. Import this before any schema is used (env.ts, root layout).
 */
z.config({ jitless: true });

export {};
