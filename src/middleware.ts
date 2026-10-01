// Next 15 entrypoint. The gate itself lives in ./proxy.ts (named for Next 16,
// which renames middleware.ts → proxy.ts). Re-export so it's active on Next 15.
export { proxy as middleware, config } from "./proxy";
