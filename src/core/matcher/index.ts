import type { FieldDef } from '../../common/types';
import { BUILTIN_FIELD_DEFS } from '../templates/defaults';

export interface FieldDescriptor {
  elementId?: string;
  name?: string;
  autocomplete?: string;
  type?: string;
  label?: string;
  placeholder?: string;
  ariaLabel?: string;
  maxLength?: number;
  isFilled?: boolean;
  optionsSummary?: string;
}

export interface MatchResult {
  fieldId: string;
  confidence: number;
  reason: string;
}

// Map HTML5 autocomplete tokens directly to our canonical field IDs
const AUTOCOMPLETE_MAP: Record<string, string> = {
  'given-name': 'identity.first_name',
  'additional-name': 'identity.middle_name',
  'family-name': 'identity.last_name',
  name: 'identity.full_name',
  sex: 'identity.gender',
  gender: 'identity.gender',
  bday: 'identity.dob',
  'bday-day': 'identity.dob_day',
  'bday-month': 'identity.dob_month',
  'bday-year': 'identity.dob_year',
  tel: 'contact.phone',
  'tel-national': 'contact.phone',
  mobile: 'contact.phone',
  email: 'contact.email',
  'street-address': 'address.line1',
  'address-line1': 'address.line1',
  'address-line2': 'address.line2',
  'address-level2': 'address.city',
  'address-level1': 'address.state',
  'postal-code': 'address.pincode',
  country: 'address.country',
  'country-name': 'address.country',
  'cc-number': 'card.number',
  'cc-name': 'card.name_on_card',
  'cc-exp-month': 'card.exp_month',
  'cc-exp-year': 'card.exp_year',
};

function normalizeText(text?: string): string {
  if (!text) return '';
  return text
    .replace(/([a-z])([A-Z])/g, '$1 $2') // split camelCase (e.g. travellerGender -> traveller gender)
    .toLowerCase()
    .replace(/[_-]/g, ' ')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Baseline field matcher using autocomplete attributes, labels, names, and keywords.
 */
export function matchField(
  descriptor: FieldDescriptor,
  availableFieldDefs: FieldDef[] = BUILTIN_FIELD_DEFS
): MatchResult | null {
  // 1. Direct Autocomplete Attribute Match (Highest Confidence: 1.0)
  if (descriptor.autocomplete) {
    const tokens = descriptor.autocomplete.toLowerCase().trim().split(/\s+/);
    for (const token of tokens) {
      if (AUTOCOMPLETE_MAP[token]) {
        return {
          fieldId: AUTOCOMPLETE_MAP[token],
          confidence: 1.0,
          reason: `Matched HTML5 autocomplete="${token}"`,
        };
      }
    }
  }

  // Pre-normalize descriptor signals
  const normLabel = normalizeText(descriptor.label);
  const normAria = normalizeText(descriptor.ariaLabel);
  const normName = normalizeText(descriptor.name);
  const normId = normalizeText(descriptor.elementId);
  const normPlaceholder = normalizeText(descriptor.placeholder);
  const normOptions = normalizeText(descriptor.optionsSummary);

  const combinedText = `${normLabel} ${normAria} ${normName} ${normId} ${normPlaceholder} ${normOptions}`;

  let bestMatch: MatchResult | null = null;
  let highestScore = 0;

  for (const def of availableFieldDefs) {
    let score = 0;
    let matchReason = '';

    // Direct Option-content Matching for Select elements
    if (def.id === 'identity.gender' && normOptions) {
      const optWords = normOptions.split(/\s+/);
      if (
        (optWords.includes('male') && optWords.includes('female')) ||
        (normOptions.includes('पुरुष') && normOptions.includes('महिला'))
      ) {
        score = Math.max(score, 0.95);
        matchReason = 'Dropdown options contain Male/Female choices';
      }
    }

    if (def.id === 'travel.berth_pref' && normOptions) {
      if (normOptions.includes('lower') || normOptions.includes('berth')) {
        score = Math.max(score, 0.90);
        matchReason = 'Dropdown options contain train berth choices';
      }
    }

    if (def.id === 'travel.food_pref' && normOptions) {
      if (normOptions.includes('veg') || normOptions.includes('meal')) {
        score = Math.max(score, 0.90);
        matchReason = 'Dropdown options contain food choices';
      }
    }

    // Check exact label match
    const defNormLabel = normalizeText(def.label);
    if (normLabel && (normLabel === defNormLabel || normLabel.includes(defNormLabel))) {
      score = Math.max(score, 0.85);
      matchReason = `Matched label "${def.label}"`;
    }

    if (normAria && (normAria === defNormLabel || normAria.includes(defNormLabel))) {
      score = Math.max(score, 0.82);
      matchReason = `Matched aria-label "${def.label}"`;
    }

    // Check keywords across attributes
    for (const kw of def.keywords) {
      const cleanKw = normalizeText(kw);
      if (!cleanKw) continue;

      if (normLabel.split(/\s+/).includes(cleanKw) || normLabel === cleanKw) {
        if (score < 0.80) {
          score = 0.80;
          matchReason = `Matched keyword "${kw}" in label`;
        }
      } else if (normName.split(/\s+/).includes(cleanKw) || normName === cleanKw) {
        if (score < 0.70) {
          score = 0.70;
          matchReason = `Matched keyword "${kw}" in name attribute`;
        }
      } else if (normId.split(/\s+/).includes(cleanKw) || normId === cleanKw) {
        if (score < 0.65) {
          score = 0.65;
          matchReason = `Matched keyword "${kw}" in ID attribute`;
        }
      } else if (normPlaceholder.includes(cleanKw)) {
        if (score < 0.60) {
          score = 0.60;
          matchReason = `Matched keyword "${kw}" in placeholder`;
        }
      } else if (combinedText.includes(cleanKw)) {
        if (score < 0.50) {
          score = 0.50;
          matchReason = `Found keyword "${kw}" in field signals`;
        }
      }
    }

    // Input type boost/penalty
    if (score > 0) {
      if (def.type === 'phone' && descriptor.type === 'tel') score += 0.05;
      if (def.type === 'email' && descriptor.type === 'email') score += 0.05;
      if (def.type === 'date' && descriptor.type === 'date') score += 0.05;
    }

    if (score > highestScore) {
      highestScore = score;
      bestMatch = {
        fieldId: def.id,
        confidence: Math.min(1.0, score),
        reason: matchReason,
      };
    }
  }

  // Minimum threshold for baseline match
  if (bestMatch && bestMatch.confidence >= 0.40) {
    return bestMatch;
  }

  return null;
}
