import { forwardRef, type InputHTMLAttributes } from "react";

import { cn } from "@/lib/cn";
import { cleanAmountOnChange } from "@/lib/format/amount-input";

import { inputVariants } from "./variants";

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size"> {
  invalid?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, invalid, onChange, ...props },
  ref,
) {
  // Amount fields (inputMode="decimal") clean as you type: "24,999" -> "24999", "15%" -> "15".
  // Everything downstream (Number(), toPesewas, the API) then gets a plain number.
  const handleChange = props.inputMode === "decimal" ? cleanAmountOnChange(onChange) : onChange;
  return (
    <input
      ref={ref}
      className={cn(inputVariants({ invalid: invalid ?? false }), className)}
      onChange={handleChange}
      {...props}
    />
  );
});
