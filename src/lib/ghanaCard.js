export function normalizeGhanaCardNumber(value) {
  if (typeof value !== 'string') return null;

  const compact = value.trim().toUpperCase().replace(/\s/g, '');
  let digits;

  if (/^GHA-?\d{9}-?\d$/.test(compact)) {
    digits = compact.slice(3).replace(/-/g, '');
  } else if (/^\d{10}$/.test(compact)) {
    digits = compact;
  } else {
    return null;
  }

  return `GHA-${digits.slice(0, 9)}-${digits[9]}`;
}
