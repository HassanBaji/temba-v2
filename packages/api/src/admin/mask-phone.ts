import { CALLING_COUNTRIES } from "@repo/domain/phone-number";

/** `+973 •••• 1234`: the country and the last four digits, and never the length. */
export function maskPhone(phoneNumber: string | null): string | null {
  if (!phoneNumber) {
    return null;
  }
  const digits = phoneNumber.replace(/\D/g, "");
  const country = CALLING_COUNTRIES.find((item) =>
    digits.startsWith(item.callingCode),
  );
  const code = country ? `+${country.callingCode} ` : "";
  return digits.length < 8 ? "••••" : `${code}•••• ${digits.slice(-4)}`;
}
