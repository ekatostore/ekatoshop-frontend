/**
 * fetch for openapi-fetch that sends request bodies with a Content-Length.
 *
 * openapi-fetch hands fetch a `Request` object (after middleware has set the
 * auth and forwarding headers). Node re-sends a Request's body as a stream,
 * i.e. `Transfer-Encoding: chunked` with no length. Django's runserver (and
 * some proxies) can't read chunked request bodies: the body arrives empty
 * ("This field is required") and the leftover chunk is logged as
 * `Bad request syntax ('3a')`. Buffering the body first gives a normal
 * fixed-length request.
 */
export async function bufferedFetch(input: Request): Promise<Response> {
  const hasBody = input.method !== "GET" && input.method !== "HEAD";
  const body = hasBody ? await input.arrayBuffer() : undefined;
  return fetch(input.url, {
    method: input.method,
    headers: input.headers,
    body: body && body.byteLength > 0 ? body : undefined,
    cache: input.cache,
    redirect: input.redirect,
    signal: input.signal,
  });
}
