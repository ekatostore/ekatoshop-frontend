/**
 * Drop null-valued keys from a request body.
 *
 * This backend's OpenAPI marks many optional fields as **non-nullable** (send a
 * value or omit the key - but not `null`), while our form inputs use `| null`
 * for "empty". Coalescing `null → omit` satisfies the generated request types
 * and is equivalent to "no value" on create.
 *
 * Note: on PATCH this means a genuinely-nullable field can't be *cleared* by
 * sending `null` (omit leaves it unchanged). None of the current forms rely on
 * that; revisit if a "clear this field" action is ever needed.
 */
export function noNulls<T extends object>(
  input: T,
): { [K in keyof T]: Exclude<T[K], null> } {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (value !== null) out[key] = value;
  }
  return out as { [K in keyof T]: Exclude<T[K], null> };
}
