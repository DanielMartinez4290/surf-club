// US numbers only, matching the backend.

/** Digits only, without a leading US country code: "(512) 555-0100" -> "5125550100". */
export const phoneDigits = (input: string): string => {
  const digits = input.replace(/\D/g, '');
  return digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits;
};

/** "5125550100" or "+15125550100" -> "(512) 555-0100"; anything else is returned unchanged. */
export const formatPhone = (stored: string): string => {
  const d = phoneDigits(stored);
  return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : stored;
};
