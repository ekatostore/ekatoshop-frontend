/** A legal page as data: the page component renders any document shaped like this. */
export type LegalBlock = string | { list: string[] };

export interface LegalSection {
  id: string;
  title: string;
  blocks: LegalBlock[];
}

export interface LegalDoc {
  title: string;
  /** ISO date the text last changed. */
  updated: string;
  intro: string;
  /** "The short version": 4–6 plain sentences above the full text. */
  summary: string[];
  sections: LegalSection[];
}

/** The live settings the documents quote, so the text never drifts from the app. */
export interface LegalFacts {
  cancelRefundDays: { min: number; max: number };
  refundSlaDays: number;
  damageReportHours: number;
  contact: string;
}
