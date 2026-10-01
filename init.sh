#!/usr/bin/env bash
# ekatostore-web — project bootstrap
# Run from the directory that should CONTAIN the project.
set -euo pipefail

APP=ekatostore-web

# 1 ─ Scaffold: Next.js (App Router) + TS + Tailwind v4 + ESLint + src/ + React Compiler, on Bun
bun create next-app "$APP" \
  --typescript --tailwind --eslint --app --src-dir \
  --import-alias "@/*" --use-bun --react-compiler --yes

cd "$APP"

# 2 ─ Runtime dependencies
bun add \
  @tanstack/react-query @tanstack/react-query-devtools @tanstack/react-table \
  zustand immer \
  react-hook-form @hookform/resolvers zod \
  @t3-oss/env-nextjs server-only client-only \
  openapi-fetch \
  @base-ui/react class-variance-authority clsx tailwind-merge tw-animate-css \
  lucide-react sonner input-otp \
  libphonenumber-js nuqs date-fns recharts

# 3 ─ Dev dependencies
bun add -d \
  openapi-typescript \
  prettier prettier-plugin-tailwindcss \
  vitest @vitejs/plugin-react jsdom \
  @testing-library/react @testing-library/user-event @testing-library/dom @testing-library/jest-dom \
  msw

# 4 ─ Scripts (+ keep Bun from running untrusted postinstalls, as in the old project)
bun --eval '
const f = Bun.file("package.json");
const pkg = await f.json();
pkg.scripts = {
  ...pkg.scripts,
  dev: "next dev",
  build: "next build",
  start: "next start",
  lint: "eslint .",
  typecheck: "tsc --noEmit",
  format: "prettier --write .",
  "format:check": "prettier --check .",
  test: "vitest",
  "api:pull": "curl -fsS \"http://127.0.0.1:8000/api/schema/?format=json\" -o openapi/ekatostore.json",
  "api:types": "openapi-typescript openapi/ekatostore.json -o src/lib/api/schema.d.ts",
  "api:sync": "bun run api:pull && bun run api:types",
};
pkg.trustedDependencies = ["sharp", "unrs-resolver"];
await Bun.write("package.json", JSON.stringify(pkg, null, 2) + "\n");
'

# 5 ─ Stricter TypeScript than the Next default
bun --eval '
const f = Bun.file("tsconfig.json");
const ts = await f.json();
Object.assign(ts.compilerOptions, {
  strict: true,
  noUncheckedIndexedAccess: true,
  noImplicitOverride: true,
  noFallthroughCasesInSwitch: true,
  forceConsistentCasingInFileNames: true,
});
await Bun.write("tsconfig.json", JSON.stringify(ts, null, 2) + "\n");
'

# 6 ─ Folder skeleton (feature-sliced; see INIT.md)
mkdir -p \
  openapi \
  src/lib/api src/lib/auth src/lib/format \
  src/components/ui src/components/layout \
  src/features/auth/{components,schemas,actions,hooks} \
  src/stores src/styles src/providers src/test

echo "✓ $APP scaffolded. Next: copy the design-system files, drop the OpenAPI JSON into openapi/, run 'bun run api:types'."
