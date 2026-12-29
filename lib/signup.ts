/**
 * Da li svako može sam da napravi nalog i svoju firmu.
 * Zatvoreno dok se ne postavi NEXT_PUBLIC_SIGNUP_OPEN=true; do tada ulaze samo pozvani članovi.
 */
export const SIGNUP_OPEN = process.env.NEXT_PUBLIC_SIGNUP_OPEN?.trim() === "true";
