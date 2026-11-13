import { matchField, type FieldDescriptor } from '../matcher';
import type { VaultData, Person, Address } from '../../common/types';
import {
  transformName,
  transformPhone,
  composeSingleLineAddress,
  transformDate,
  calculateAge,
} from '../transform';

export interface PlanItem {
  index: number;
  fieldId: string;
  label: string;
  value: string;
}

/**
 * Resolves planned values for a list of scanned field descriptors given a person and vault data.
 */
export function resolveFillPlan(
  descriptors: FieldDescriptor[],
  vault: VaultData,
  targetPersonId?: string
): PlanItem[] {
  const personId = targetPersonId || vault.settings.activePersonId || vault.people[0]?.id;
  if (!personId) return [];

  const person = vault.people.find((p) => p.id === personId);
  if (!person) return [];

  // Find linked address
  const linkedAddress: Address | undefined = person.defaultAddressId
    ? vault.addresses.find((a) => a.id === person.defaultAddressId)
    : vault.addresses[0];

  // Find name variant or fallback to person's displayName
  const nameVariant = vault.nameVariants.find((nv) => nv.personId === person.id);

  // Map of explicit field values saved for this person
  const personFieldValues = new Map<string, string>();
  for (const fv of vault.fieldValues) {
    if (fv.personId === person.id) {
      personFieldValues.set(fv.fieldId, fv.value);
    }
  }

  const plan: PlanItem[] = [];

  descriptors.forEach((descriptor, index) => {
    const match = matchField(descriptor, vault.fieldDefs);
    if (!match) return;

    let resolvedValue = '';

    switch (match.fieldId) {
      // Names
      case 'identity.first_name': {
        const first = nameVariant?.first || personFieldValues.get('identity.first_name') || person.displayName.split(' ')[0] || '';
        resolvedValue = transformName({ first, last: '' }, 'first', 'as_is', descriptor.maxLength).value;
        break;
      }
      case 'identity.middle_name': {
        const middle = nameVariant?.middle || personFieldValues.get('identity.middle_name') || '';
        resolvedValue = transformName({ first: '', middle, last: '' }, 'middle', 'as_is', descriptor.maxLength).value;
        break;
      }
      case 'identity.last_name': {
        const last = nameVariant?.last || personFieldValues.get('identity.last_name') || person.displayName.split(' ').slice(1).join(' ') || '';
        resolvedValue = transformName({ first: '', last }, 'last', 'as_is', descriptor.maxLength).value;
        break;
      }
      case 'identity.full_name': {
        const first = nameVariant?.first || personFieldValues.get('identity.first_name') || person.displayName.split(' ')[0] || '';
        const middle = nameVariant?.middle || personFieldValues.get('identity.middle_name') || '';
        const last = nameVariant?.last || personFieldValues.get('identity.last_name') || person.displayName.split(' ').slice(1).join(' ') || '';
        resolvedValue = transformName({ first, middle, last }, 'full', 'as_is', descriptor.maxLength).value;
        break;
      }
      case 'identity.gender': {
        const rawGender = personFieldValues.get('identity.gender') || '';
        if (descriptor.maxLength === 1) {
          resolvedValue = rawGender.charAt(0).toUpperCase();
        } else {
          resolvedValue = rawGender;
        }
        break;
      }
      case 'identity.dob': {
        const rawDob = personFieldValues.get('identity.dob') || '';
        const targetFormat = descriptor.type === 'date' ? 'YYYY-MM-DD' : 'DD/MM/YYYY';
        resolvedValue = transformDate(rawDob, targetFormat).value;
        break;
      }
      case 'identity.dob_day': {
        const rawDob = personFieldValues.get('identity.dob') || '';
        resolvedValue = transformDate(rawDob, 'day').value;
        break;
      }
      case 'identity.dob_month': {
        const rawDob = personFieldValues.get('identity.dob') || '';
        resolvedValue = transformDate(rawDob, 'month').value;
        break;
      }
      case 'identity.dob_year': {
        const rawDob = personFieldValues.get('identity.dob') || '';
        resolvedValue = transformDate(rawDob, 'year').value;
        break;
      }
      case 'identity.age': {
        const rawDob = personFieldValues.get('identity.dob') || '';
        resolvedValue = rawDob ? calculateAge(rawDob).toString() : '';
        break;
      }
      case 'identity.father_name': {
        resolvedValue = personFieldValues.get('identity.father_name') || '';
        break;
      }

      // Contact
      case 'contact.phone': {
        const rawPhone = personFieldValues.get('contact.phone') || '';
        resolvedValue = transformPhone(rawPhone, 'digits_10', descriptor.maxLength).value;
        break;
      }
      case 'contact.alt_phone': {
        const rawPhone = personFieldValues.get('contact.alt_phone') || '';
        resolvedValue = transformPhone(rawPhone, 'digits_10', descriptor.maxLength).value;
        break;
      }
      case 'contact.email': {
        resolvedValue = personFieldValues.get('contact.email') || '';
        break;
      }

      // Address
      case 'address.line1': {
        if (linkedAddress) {
          resolvedValue = linkedAddress.line1;
        } else {
          resolvedValue = personFieldValues.get('address.line1') || '';
        }
        break;
      }
      case 'address.line2': {
        if (linkedAddress) {
          resolvedValue = linkedAddress.line2;
        } else {
          resolvedValue = personFieldValues.get('address.line2') || '';
        }
        break;
      }
      case 'address.city': {
        if (linkedAddress) {
          resolvedValue = linkedAddress.city;
        } else {
          resolvedValue = personFieldValues.get('address.city') || '';
        }
        break;
      }
      case 'address.state': {
        if (linkedAddress) {
          resolvedValue = linkedAddress.state;
        } else {
          resolvedValue = personFieldValues.get('address.state') || '';
        }
        break;
      }
      case 'address.pincode': {
        if (linkedAddress) {
          resolvedValue = linkedAddress.pincode;
        } else {
          resolvedValue = personFieldValues.get('address.pincode') || '';
        }
        break;
      }
      case 'address.full': {
        if (linkedAddress) {
          resolvedValue = composeSingleLineAddress(linkedAddress);
        }
        break;
      }

      // Default: look up in explicit personFieldValues
      default: {
        resolvedValue = personFieldValues.get(match.fieldId) || '';
        break;
      }
    }

    if (resolvedValue && resolvedValue.trim().length > 0) {
      plan.push({
        index,
        fieldId: match.fieldId,
        label: descriptor.label || descriptor.name || match.fieldId,
        value: resolvedValue.trim(),
      });
    }
  });

  return plan;
}
