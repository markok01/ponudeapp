import type { MouseEvent } from "react";

/**
 * Dugmad sa animacijom sama pokreću posao, pa submit dugme ne šalje formu,
 * već samo proverava obavezna polja (Enter u polju i dalje radi).
 */
export function formIsReady(event: MouseEvent<HTMLButtonElement>): boolean {
  const button = event.currentTarget;
  if (button.type !== "submit" || !button.form) return true;
  event.preventDefault();
  return button.form.reportValidity();
}
