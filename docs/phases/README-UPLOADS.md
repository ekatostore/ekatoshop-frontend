# Cloudinary image uploads (signed direct)

A reusable signed-upload flow for campaign and product images, plus a patch that
switches Phase 6's campaign image editor from a raw-URL field to it. Depends on
Phases 0–1 and 6.

Verified: every file parses; uploads types + cloudinary helpers type-check strict.

## The flow (bytes never touch our server)

1. **Sign** — `signUpload(folder)` Server Action → `POST /platform/uploads/sign/`
   (staff) → `{cloud_name, api_key, timestamp, folder, signature, upload_url}`.
   A `storage_unconfigured` 503 comes back as a normal action error, so the UI
   says "uploads aren't configured yet" instead of throwing.
2. **Upload** — the browser POSTs the file straight to `upload_url` with the
   signed params, and Cloudinary returns `secure_url`.
3. **Attach** — that `secure_url` is stored on `CampaignImage.url` /
   `ProductMedia.url` via the existing create endpoints.

## Files

```
src/features/uploads/
├─ types.ts            UploadFolder, UploadSignature (open to extra signed params)
├─ sign.ts             signUpload(folder) — Server Action
├─ cloudinary.ts       uploadToCloudinary(file, signed) · cldUrl(url, {w,h,fill})
└─ image-uploader.tsx  <ImageUploader folder onUploaded /> (pick → sign → upload)
src/features/ops-campaigns/components/
└─ image-editor.tsx    PATCH: uploads via <ImageUploader>, thumbnails via cldUrl
```

## Two things baked in

**Free optimization at delivery.** Thumbnails render through `cldUrl(url, {w,h,fill})`
→ `.../upload/f_auto,q_auto,c_fill,w_,h_/...`, so Cloudinary serves WebP/AVIF at
auto quality and the right size with no stored variants — lighter for
mobile-data buyers. `cldUrl` only rewrites Cloudinary URLs; anything else passes
through untouched.

**Future-proof params.** `uploadToCloudinary` forwards *every* field the sign
endpoint returned (except `upload_url`/`cloud_name`) verbatim. So if you later
sign `allowed_formats`, a size cap, or an upload preset into the response, they
ride along with no frontend change.

## On enforcing ingest constraints

The client checks type (JPG/PNG/WebP) and size (<10 MB) for fast feedback, but
that's cosmetic — a determined client can skip it. **My recommendation: sign
`allowed_formats` (and a `max_file_size`, or point at a signed upload preset)
into the sign response.** Because the signature covers those params, the client
can't override them, and the uploader already forwards whatever you return — so
it's enforced at ingest with zero frontend work. Say the word and this side is
ready for it.

## Applying the patch

`image-editor.tsx` here replaces the Phase 6 file of the same path. Everything
else in Phase 6 is unchanged; the create/delete image actions it calls are the
same.

## Reused in Phase 9

Product media (`ProductMedia.url`) will use the same `<ImageUploader folder="products">`
and `cldUrl` — this is the shared piece.
