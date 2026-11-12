export interface NameParts {
  first: string;
  middle?: string;
  last: string;
}

export type NameFormat = 'full' | 'first_last' | 'last_first' | 'first' | 'last' | 'middle';
export type CasingOption = 'as_is' | 'uppercase' | 'lowercase' | 'titlecase';

export function applyCasing(text: string, casing: CasingOption): string {
  if (!text) return '';
  switch (casing) {
    case 'uppercase':
      return text.toUpperCase();
    case 'lowercase':
      return text.toLowerCase();
    case 'titlecase':
      return text
        .toLowerCase()
        .split(' ')
        .map((word) => (word ? word.charAt(0).toUpperCase() + word.slice(1) : ''))
        .join(' ');
    case 'as_is':
    default:
      return text;
  }
}

/**
 * Transforms name parts according to requested format and casing.
 */
export function transformName(
  parts: NameParts,
  format: NameFormat = 'full',
  casing: CasingOption = 'as_is',
  maxLength?: number
): { value: string; warning?: string } {
  const first = (parts.first || '').trim();
  const middle = (parts.middle || '').trim();
  const last = (parts.last || '').trim();

  let composed = '';
  switch (format) {
    case 'first':
      composed = first;
      break;
    case 'last':
      composed = last;
      break;
    case 'middle':
      composed = middle;
      break;
    case 'first_last':
      composed = [first, last].filter(Boolean).join(' ');
      break;
    case 'last_first':
      composed = last && first ? `${last}, ${first}` : last || first;
      break;
    case 'full':
    default:
      composed = [first, middle, last].filter(Boolean).join(' ');
      break;
  }

  let finalValue = applyCasing(composed, casing);
  let warning: string | undefined;

  if (maxLength && finalValue.length > maxLength) {
    warning = `Value truncated from ${finalValue.length} to ${maxLength} characters`;
    finalValue = finalValue.slice(0, maxLength);
  }

  return { value: finalValue, warning };
}

export type PhoneFormat = 'digits_10' | 'with_plus_91' | 'with_leading_zero';

/**
 * Transforms Indian phone numbers into various standard representations.
 */
export function transformPhone(
  rawPhone: string,
  format: PhoneFormat = 'digits_10',
  maxLength?: number
): { value: string; warning?: string } {
  if (!rawPhone) return { value: '' };

  // Strip non-digit characters
  let digits = rawPhone.replace(/\D/g, '');

  // Strip leading 91 or 0 if 12 or 11 digits respectively
  if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }

  let formatted = digits;
  if (format === 'with_plus_91') {
    formatted = `+91${digits}`;
  } else if (format === 'with_leading_zero') {
    formatted = `0${digits}`;
  } else {
    formatted = digits;
  }

  let warning: string | undefined;
  if (maxLength && formatted.length > maxLength) {
    // If maxLength is 10 and we had country code, fall back to digits_10
    if (maxLength === 10 && digits.length === 10) {
      formatted = digits;
    } else {
      warning = `Phone truncated to ${maxLength} chars`;
      formatted = formatted.slice(0, maxLength);
    }
  }

  return { value: formatted, warning };
}

export interface AddressComponents {
  line1: string;
  line2?: string;
  landmark?: string;
  area?: string;
  city: string;
  district?: string;
  state: string;
  pincode: string;
  country?: string;
}

/**
 * Composes a clean single-line address without stray commas or empty parts.
 */
export function composeSingleLineAddress(addr: AddressComponents): string {
  const parts = [
    addr.line1,
    addr.line2,
    addr.landmark ? `Near ${addr.landmark}` : '',
    addr.area,
    addr.city,
    addr.district && addr.district !== addr.city ? addr.district : '',
    addr.state,
    addr.pincode,
  ].filter((p): p is string => Boolean(p && p.trim().length > 0));

  return parts.join(', ');
}

/**
 * Splits an address across line1 and line2 honoring line1 maxLength with word-boundary overflow.
 */
export function splitAddressLine(
  fullLine: string,
  line1MaxLength: number = 30
): { line1: string; line2: string } {
  const trimmed = fullLine.trim();
  if (trimmed.length <= line1MaxLength) {
    return { line1: trimmed, line2: '' };
  }

  // Find last space before or at line1MaxLength
  let splitIndex = trimmed.lastIndexOf(' ', line1MaxLength);
  if (splitIndex === -1 || splitIndex < 10) {
    // No good space found, hard cut
    splitIndex = line1MaxLength;
  }

  const line1 = trimmed.slice(0, splitIndex).trim();
  const line2 = trimmed.slice(splitIndex).trim();
  return { line1, line2 };
}

export type DateFormat =
  | 'YYYY-MM-DD'
  | 'DD/MM/YYYY'
  | 'DD-MM-YYYY'
  | 'DD-Mon-YYYY'
  | 'day'
  | 'month'
  | 'year';

const MONTH_NAMES_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

/**
 * Standardizes date string input and outputs the requested format.
 * Accepts ISO (YYYY-MM-DD) or DD/MM/YYYY or timestamp.
 */
export function transformDate(
  rawDate: string,
  targetFormat: DateFormat = 'DD/MM/YYYY'
): { value: string; warning?: string } {
  if (!rawDate) return { value: '' };

  let day = 0;
  let month = 0; // 1-12
  let year = 0;

  // Try parsing ISO YYYY-MM-DD
  const isoMatch = rawDate.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    year = parseInt(isoMatch[1], 10);
    month = parseInt(isoMatch[2], 10);
    day = parseInt(isoMatch[3], 10);
  } else {
    // Try DD/MM/YYYY or DD-MM-YYYY
    const dmyMatch = rawDate.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
    if (dmyMatch) {
      day = parseInt(dmyMatch[1], 10);
      month = parseInt(dmyMatch[2], 10);
      year = parseInt(dmyMatch[3], 10);
    } else {
      const parsed = new Date(rawDate);
      if (!isNaN(parsed.getTime())) {
        day = parsed.getDate();
        month = parsed.getMonth() + 1;
        year = parsed.getFullYear();
      } else {
        return { value: rawDate, warning: 'Unrecognized date format' };
      }
    }
  }

  const pad2 = (n: number) => n.toString().padStart(2, '0');

  switch (targetFormat) {
    case 'YYYY-MM-DD':
      return { value: `${year}-${pad2(month)}-${pad2(day)}` };
    case 'DD/MM/YYYY':
      return { value: `${pad2(day)}/${pad2(month)}/${year}` };
    case 'DD-MM-YYYY':
      return { value: `${pad2(day)}-${pad2(month)}-${year}` };
    case 'DD-Mon-YYYY':
      return { value: `${pad2(day)}-${MONTH_NAMES_SHORT[month - 1] || 'Jan'}-${year}` };
    case 'day':
      return { value: pad2(day) };
    case 'month':
      return { value: pad2(month) };
    case 'year':
      return { value: year.toString() };
    default:
      return { value: `${pad2(day)}/${pad2(month)}/${year}` };
  }
}

/**
 * Calculates exact age in completed years from Date of Birth.
 */
export function calculateAge(dobString: string, asOfDate: Date = new Date()): number {
  if (!dobString) return 0;
  const { value: isoDate } = transformDate(dobString, 'YYYY-MM-DD');
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return 0;

  const birthDate = new Date(y, m - 1, d);
  let age = asOfDate.getFullYear() - birthDate.getFullYear();
  const monthDiff = asOfDate.getMonth() - birthDate.getMonth();

  if (monthDiff < 0 || (monthDiff === 0 && asOfDate.getDate() < birthDate.getDate())) {
    age--;
  }

  return Math.max(0, age);
}
