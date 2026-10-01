import type { FieldValues, Path, UseFormSetError } from "react-hook-form";

import { isApiError } from "./errors";

/**
 * Push a failed mutation into a react-hook-form: field errors land on their
 * fields, anything else is returned for the form-level callout.
 *
 *   const formError = applyApiError(error, form.setError);
 */
export function applyApiError<TFieldValues extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<TFieldValues>,
): string | undefined {
  if (!isApiError(error)) {
    return "Something went wrong. Try again.";
  }

  if (error.fieldErrors) {
    let matched = false;
    for (const [field, messages] of Object.entries(error.fieldErrors)) {
      const message = messages[0];
      if (!message) continue;
      setError(field as Path<TFieldValues>, { type: "server", message });
      matched = true;
    }
    if (matched) return undefined;
  }

  return error.detail;
}

/**
 * Bridge a Server Action result error into a react-hook-form.
 *
 * `applyApiError` above is for *thrown* ApiError instances (client-side). Server
 * Actions instead return a plain ActionError object that has crossed the RSC
 * boundary (so it can never be a class instance). This maps its field errors
 * onto the form and returns anything else for the form-level callout.
 *
 *   const formError = applyActionError(res.error, form.setError);
 */
export function applyActionError<TFieldValues extends FieldValues>(
  error: { detail: string; fieldErrors?: Record<string, string[]> },
  setError: UseFormSetError<TFieldValues>,
): string | undefined {
  if (error.fieldErrors) {
    let matched = false;
    for (const [field, messages] of Object.entries(error.fieldErrors)) {
      const message = messages[0];
      if (!message) continue;
      setError(field as Path<TFieldValues>, { type: "server", message });
      matched = true;
    }
    if (matched) return undefined;
  }
  return error.detail;
}
