/* Ekatostore service worker: installable app + offline reading.

   Pages: always fetched fresh from the network. A copy of each page you visit is
   kept so it can be read offline - up to MAX_PAGES, each for up to MAX_AGE_DAYS:
     - public pages (home, live, browse, categories, group buys, help, policies);
     - private pages (orders, account, saved, requests, notifications) only while
       someone is signed in - and ALL of them are deleted the moment the signed-in
       person changes or signs out (the page tells us who's signed in: "session").
   Never kept: checkout, login/signup, Ops, API calls, search, dev pages.
   Offline: the saved copy is served, stamped with when it was saved (the page
   shows "You're offline: showing what you saw at 10:42"); with no copy, /offline.
   Next's static files and brand icons are cached once (content-hashed). */
const VERSION = "eka-v2";
const SHELL = `${VERSION}-shell`;
const PUBLIC = `${VERSION}-pages`;
const PRIVATE = `${VERSION}-private`;
const OFFLINE = "/offline";
const MAX_PAGES = 40;
const MAX_AGE_DAYS = 7;
const SESSION_KEY = "/__eka/session";

const PUBLIC_EXACT = ["/", "/live", "/browse", "/how-it-works", "/install", "/support", "/terms", "/privacy", "/refund-policy"];
const PUBLIC_PREFIX = ["/categories/", "/campaigns/", "/c/", "/support/help/"];
const PRIVATE_EXACT = ["/orders", "/account", "/saved", "/requests", "/notifications"];
const PRIVATE_PREFIX = ["/orders/", "/account/"];
const NEVER = ["/checkout", "/login", "/signup", "/verify", "/forgot-password", "/password-updated", "/ops", "/api", "/secure", "/dev", "/search", "/offline", "/google"];

/** "public" | "private" | null - which saved-pages cache a path belongs in (if any). */
function cacheKind(pathname) {
  const p = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (NEVER.some((n) => p === n || p.startsWith(`${n}/`))) return null;
  if (/\/(receipt|download|edit)(\/|$)/.test(p)) return null;
  if (PRIVATE_EXACT.includes(p) || PRIVATE_PREFIX.some((x) => p.startsWith(x))) return "private";
  if (PUBLIC_EXACT.includes(p) || PUBLIC_PREFIX.some((x) => p.startsWith(x))) return "public";
  return null;
}

/** The saved HTML, stamped so the page can say when it was saved. */
function savedHtml(html, savedAt) {
  const meta = `<meta name="eka-offline-saved" content="${savedAt}">`;
  return html.includes("<head>") ? html.replace("<head>", `<head>${meta}`) : meta + html;
}

self.__eka = { cacheKind, savedHtml }; // for tests

async function currentUser() {
  const hit = await (await caches.open(SHELL)).match(SESSION_KEY);
  return hit ? hit.text() : "";
}

async function trim(cacheName) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  const now = Date.now();
  const rows = await Promise.all(keys.map(async (req) => {
    const res = await cache.match(req);
    return { req, at: Number(res?.headers.get("x-eka-saved-at-ms") || 0) };
  }));
  const stale = rows.filter((r) => now - r.at > MAX_AGE_DAYS * 86400000);
  const fresh = rows.filter((r) => now - r.at <= MAX_AGE_DAYS * 86400000).sort((a, b) => b.at - a.at);
  await Promise.all([...stale, ...fresh.slice(MAX_PAGES)].map((r) => cache.delete(r.req)));
}

/** `res` is our own copy of the page (cloned before the browser read it). */
async function savePage(req, res, kind) {
  if (kind === "private" && !(await currentUser())) return;
  const type = res.headers.get("content-type") || "";
  if (!res.ok || !type.includes("text/html")) return;
  const body = await res.text();
  const headers = new Headers({ "content-type": type, "x-eka-saved-at-ms": String(Date.now()),
                                "x-eka-saved-at": new Date().toISOString() });
  const name = kind === "private" ? PRIVATE : PUBLIC;
  await (await caches.open(name)).put(new URL(req.url).pathname, new Response(body, { headers }));
  await trim(name);
}

async function offlinePage(req, kind) {
  const path = new URL(req.url).pathname;
  if (kind) {
    if (kind === "private" && !(await currentUser())) return caches.match(OFFLINE);
    const hit = await (await caches.open(kind === "private" ? PRIVATE : PUBLIC)).match(path);
    if (hit) {
      const html = savedHtml(await hit.text(), hit.headers.get("x-eka-saved-at") || "");
      return new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } });
    }
  }
  return caches.match(OFFLINE);
}

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll([OFFLINE, "/brand/ekatostore-icon-192.png"])).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// The page says who's signed in ("" = nobody). A change wipes every saved private page.
self.addEventListener("message", (e) => {
  const msg = e.data || {};
  if (msg.type !== "session") return;
  const user = String(msg.user || "");
  e.waitUntil((async () => {
    const shell = await caches.open(SHELL);
    if ((await currentUser()) !== user) await caches.delete(PRIVATE);
    await shell.put(SESSION_KEY, new Response(user));
  })());
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === "navigate") {
    const kind = cacheKind(url.pathname);
    e.respondWith(
      fetch(req)
        .then((res) => {
          // Copy NOW: the browser starts reading `res` as soon as we return it.
          if (kind) e.waitUntil(savePage(req, res.clone(), kind).catch(() => undefined));
          return res;
        })
        .catch(() => offlinePage(req, kind)),
    );
    return;
  }
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/brand/")) {
    e.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(SHELL).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
  }
});
