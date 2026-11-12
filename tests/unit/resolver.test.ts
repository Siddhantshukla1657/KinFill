import { describe, it, expect } from 'vitest';
import { resolveFillPlan } from '../../src/core/resolver';
import { VaultData } from '../../src/common/types';
import { BUILTIN_FIELD_DEFS } from '../../src/core/templates/defaults';

describe('Fill Plan Resolver', () => {
  const mockVault: VaultData = {
    schemaVersion: 1,
    people: [
      {
        id: 'p1',
        displayName: 'Siddhant Shukla',
        relationship: 'Self',
        isSelf: true,
        defaultAddressId: 'addr1',
        createdAt: '2026-01-01',
        updatedAt: '2026-01-01',
      },
    ],
    addresses: [
      {
        id: 'addr1',
        label: 'Home',
        line1: 'House 42, Green Park',
        line2: 'Main Road',
        city: 'New Delhi',
        state: 'Delhi',
        pincode: '110016',
        country: 'India',
      },
    ],
    nameVariants: [
      {
        id: 'nv1',
        personId: 'p1',
        label: 'Default',
        first: 'Siddhant',
        middle: 'Kumar',
        last: 'Shukla',
      },
    ],
    fieldDefs: BUILTIN_FIELD_DEFS,
    fieldValues: [
      { personId: 'p1', fieldId: 'contact.phone', value: '+91 9876543210' },
      { personId: 'p1', fieldId: 'contact.email', value: 'siddhant@example.com' },
      { personId: 'p1', fieldId: 'identity.dob', value: '2000-05-20' },
    ],
    settings: {
      activePersonId: 'p1',
      lockTimeoutMinutes: 15,
      previewDefault: true,
      theme: 'system',
      allowedSensitiveDomains: [],
    },
    rules: [],
    aliases: [],
  };

  it('correctly maps scanned fields to person data and transforms values', () => {
    const descriptors = [
      { autocomplete: 'given-name', label: 'First Name' },
      { autocomplete: 'family-name', label: 'Last Name' },
      { autocomplete: 'email', label: 'Email' },
      { autocomplete: 'tel', label: 'Mobile' },
      { autocomplete: 'address-line1', label: 'Street Address' },
      { autocomplete: 'postal-code', label: 'Postal Code' },
    ];

    const plan = resolveFillPlan(descriptors, mockVault, 'p1');

    expect(plan.length).toBe(6);
    expect(plan[0].value).toBe('Siddhant');
    expect(plan[1].value).toBe('Shukla');
    expect(plan[2].value).toBe('siddhant@example.com');
    expect(plan[3].value).toBe('9876543210'); // digits normalized
    expect(plan[4].value).toBe('House 42, Green Park');
    expect(plan[5].value).toBe('110016');
  });
});
