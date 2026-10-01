/**
 * Why a receipt PDF couldn't be downloaded. The download route sends the buyer
 * back to the receipt page with ?pdf=<problem>; the page looks the message up
 * here. A short code (never the message itself) travels in the URL, so a link
 * can't make the page show arbitrary text.
 */
export type PdfProblem = "not_paid" | "not_found" | "failed";

export const PDF_PROBLEM_MESSAGE: Record<PdfProblem, string> = {
  not_paid: "There’s no receipt until the order is paid.",
  not_found: "We couldn’t find a receipt for this order.",
  failed: "We couldn’t prepare the PDF. Try again in a moment.",
};

/** The backend's answer -> what to tell the buyer. */
export function pdfProblem(status: number, code?: string | null): PdfProblem {
  if (code === "not_paid" || status === 409) return "not_paid";
  if (status === 404) return "not_found";
  return "failed";
}

/** ?pdf= from the URL -> a known problem, or null (anything else is ignored). */
export function pdfProblemFrom(value: string | string[] | undefined): PdfProblem | null {
  const v = Array.isArray(value) ? value[0] : value;
  return v && v in PDF_PROBLEM_MESSAGE ? (v as PdfProblem) : null;
}
