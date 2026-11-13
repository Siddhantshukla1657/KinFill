import { describe, it, expect } from 'vitest';
import { matchField } from '../../src/core/matcher';

describe('Baseline Field Matcher', () => {
  it('matches standard HTML5 autocomplete tokens with 1.0 confidence', () => {
    const res = matchField({ autocomplete: 'given-name' });
    expect(res).not.toBeNull();
    expect(res?.fieldId).toBe('identity.first_name');
    expect(res?.confidence).toBe(1.0);
  });

  it('matches field by explicit label', () => {
    const res = matchField({ label: 'Mobile Number', type: 'tel' });
    expect(res).not.toBeNull();
    expect(res?.fieldId).toBe('contact.phone');
    expect(res?.confidence).toBeGreaterThanOrEqual(0.85);
  });

  it('matches field by name/id keywords', () => {
    const res = matchField({ name: 'txt_pincode', elementId: 'user_zip' });
    expect(res).not.toBeNull();
    expect(res?.fieldId).toBe('address.pincode');
  });

  it('matches placeholder text', () => {
    const res = matchField({ placeholder: 'Enter your 12-digit Aadhaar' });
    expect(res).not.toBeNull();
    expect(res?.fieldId).toBe('id.aadhaar');
  });

  it('matches camelCase attribute names like travellerGender and passengerGender', () => {
    const res1 = matchField({ name: 'travellerGender' });
    expect(res1).not.toBeNull();
    expect(res1?.fieldId).toBe('identity.gender');

    const res2 = matchField({ elementId: 'passengerGender' });
    expect(res2).not.toBeNull();
    expect(res2?.fieldId).toBe('identity.gender');
  });

  it('matches dropdown by optionsSummary containing Male and Female even without name or label', () => {
    const res = matchField({
      type: 'select',
      optionsSummary: 'Select Gender Male Female Other',
    });
    expect(res).not.toBeNull();
    expect(res?.fieldId).toBe('identity.gender');
    expect(res?.confidence).toBeGreaterThanOrEqual(0.90);
  });

  it('returns null for unrelated or unknown fields', () => {
    const res = matchField({ name: 'random_field_xyz_99' });
    expect(res).toBeNull();
  });
});
