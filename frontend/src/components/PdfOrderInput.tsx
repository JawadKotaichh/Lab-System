import { FieldError, numberError, type FormValidation } from "./FormValidation";
import { inputFormAttributeListItemInput, inputFormAttributeListItemLabel } from "../style";

export type PdfOrder = number | null;

export const pdfOrderRule = (value?: PdfOrder) => ({
  name: "pdf_order",
  label: "PDF order",
  error: value == null ? null : numberError(value, "PDF order", true, true),
});

interface PdfOrderInputProps {
  validation: FormValidation;
  value?: PdfOrder;
  onChange: (value: PdfOrder) => void;
  // What the number is compared with, e.g. "in its category".
  among: string;
  width?: "w-70" | "w-full";
}

export default function PdfOrderInput({ validation, value, onChange, among, width = "w-70" }: PdfOrderInputProps) {
  const hintId = validation.id("pdf_order-hint");
  const field = validation.field("pdf_order");
  return (
    <>
      <label htmlFor={field.id} className={inputFormAttributeListItemLabel}>PDF order</label>
      <input {...field} aria-describedby={[field["aria-describedby"], hintId].filter(Boolean).join(" ")}
        className={`${inputFormAttributeListItemInput} ${width}`} type="number" min="1" step="1"
        value={value ?? ""} placeholder="Optional, e.g. 10"
        onChange={e => onChange(e.target.value === "" ? null : Number(e.target.value))} />
      <p id={hintId} className={`mt-1 text-sm text-gray-600 ${width}`}>Lower numbers print first {among}. Empty prints last, from A to Z.</p>
      <FieldError validation={validation} name="pdf_order" />
    </>
  );
}
