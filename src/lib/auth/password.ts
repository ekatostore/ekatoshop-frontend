/**
 * Password rules as a policy, because staff and customers differ:
 *   staff     10+ characters and a number (Django's validators; capital and
 *             symbol are hints) - the default, unchanged
 *   customer  8+ characters, a number and a capital (as designed), served by
 *             the backend via shop/config / password-policy so the checklist
 *             can't drift from what's enforced
 * The backend also runs a common-password check; its message arrives as a
 * field error.
 */

export interface PasswordPolicy {
  minLength: number;
  requireNumber: boolean;
  requireCapital: boolean;
  /** Show "One symbol (recommended)" as a hint. */
  suggestSymbol: boolean;
}

export const STAFF_PASSWORD_POLICY: PasswordPolicy = { minLength: 10, requireNumber: true, requireCapital: false, suggestSymbol: true };

/** Fallback only - the live policy comes from the backend. */
export const CUSTOMER_PASSWORD_POLICY: PasswordPolicy = { minLength: 8, requireNumber: true, requireCapital: true, suggestSymbol: false };

export interface PasswordRule {
  id: "length" | "number" | "capital" | "symbol";
  label: string;
  /** Required by the backend, versus a recommendation. */
  required: boolean;
  test: (value: string) => boolean;
}

export function rulesFor(policy: PasswordPolicy): PasswordRule[] {
  const rules: PasswordRule[] = [
    { id: "length", label: `At least ${policy.minLength} characters`, required: true, test: (v) => v.length >= policy.minLength },
    { id: "number", label: policy.requireNumber ? "One number" : "One number (recommended)", required: policy.requireNumber, test: (v) => /\d/.test(v) },
    { id: "capital", label: policy.requireCapital ? "One capital letter" : "One capital letter (recommended)", required: policy.requireCapital, test: (v) => /[A-Z]/.test(v) },
  ];
  if (policy.suggestSymbol) rules.push({ id: "symbol", label: "One symbol (recommended)", required: false, test: (v) => /[^A-Za-z0-9]/.test(v) });
  return rules;
}

/** The staff rules, kept for existing imports. */
export const PASSWORD_RULES: readonly PasswordRule[] = rulesFor(STAFF_PASSWORD_POLICY);

export type PasswordStrength = "empty" | "weak" | "fair" | "good" | "strong";

export interface PasswordAssessment {
  strength: PasswordStrength;
  label: string;
  /** Every required rule passes - the submit button can enable. */
  meetsMinimum: boolean;
  passed: Record<PasswordRule["id"], boolean>;
  rules: PasswordRule[];
}

const LEVELS: Array<Exclude<PasswordStrength, "empty" | "weak">> = ["fair", "good", "strong"];
const LABEL: Record<PasswordStrength, string> = { empty: "", weak: "Weak", fair: "Fair", good: "Good", strong: "Strong" };

/**
 * Meeting the policy starts at a level set by how much it demands (staff's
 * two rules → Fair, the customer's three → Good); each extra - an optional
 * rule met, or 4+ characters over the minimum - steps it up, to Strong.
 */
export function assessPassword(value: string, policy: PasswordPolicy = STAFF_PASSWORD_POLICY): PasswordAssessment {
  const rules = rulesFor(policy);
  const passed = { length: false, number: false, capital: false, symbol: false };
  for (const rule of rules) passed[rule.id] = rule.test(value);
  if (!policy.suggestSymbol) passed.symbol = /[^A-Za-z0-9]/.test(value);

  const meetsMinimum = rules.every((r) => !r.required || passed[r.id]);
  if (value.length === 0) return { strength: "empty", label: "", meetsMinimum: false, passed, rules };
  if (!meetsMinimum) return { strength: "weak", label: LABEL.weak, meetsMinimum, passed, rules };

  const required = rules.filter((r) => r.required).length;
  const optionalMet = (["number", "capital", "symbol"] as const).filter(
    (id) => passed[id] && !rules.some((r) => r.id === id && r.required),
  ).length;
  const long = value.length >= policy.minLength + 4 ? 1 : 0;
  const index = Math.min(LEVELS.length - 1, required - 2 + optionalMet + long);
  const strength = LEVELS[Math.max(0, index)] as PasswordStrength;
  return { strength, label: LABEL[strength], meetsMinimum, passed, rules };
}
