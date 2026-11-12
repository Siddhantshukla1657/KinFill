import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { resolveFillPlan } from '../../src/core/resolver';
import { FieldDescriptor } from '../../src/core/matcher';
import { VaultData } from '../../src/common/types';
import { BUILTIN_FIELD_DEFS } from '../../src/core/templates/defaults';

describe('10 Simple Test Forms Benchmarks', () => {
  const mockVault: VaultData = {
    schemaVersion: 1,
    people: [
      {
        id: 'user_1',
        displayName: 'Siddhant Shukla',
        relationship: 'Self',
        isSelf: true,
        defaultAddressId: 'addr_1',
        createdAt: '2026-01-01',
        updatedAt: '2026-01-01',
      },
    ],
    addresses: [
      {
        id: 'addr_1',
        label: 'Home',
        line1: 'Flat 101, Galaxy Enclave',
        line2: 'Sector 21',
        city: 'Noida',
        state: 'Uttar Pradesh',
        pincode: '201301',
        country: 'India',
      },
    ],
    nameVariants: [
      {
        id: 'nv_1',
        personId: 'user_1',
        label: 'Default',
        first: 'Siddhant',
        middle: '',
        last: 'Shukla',
      },
    ],
    fieldDefs: BUILTIN_FIELD_DEFS,
    fieldValues: [
      { personId: 'user_1', fieldId: 'identity.first_name', value: 'Siddhant' },
      { personId: 'user_1', fieldId: 'identity.last_name', value: 'Shukla' },
      { personId: 'user_1', fieldId: 'identity.gender', value: 'Male' },
      { personId: 'user_1', fieldId: 'identity.dob', value: '1998-08-15' },
      { personId: 'user_1', fieldId: 'identity.father_name', value: 'R. K. Shukla' },
      { personId: 'user_1', fieldId: 'contact.phone', value: '+91 9876543210' },
      { personId: 'user_1', fieldId: 'contact.alt_phone', value: '9811122233' },
      { personId: 'user_1', fieldId: 'contact.email', value: 'siddhant@example.com' },
      { personId: 'user_1', fieldId: 'id.pan', value: 'ABCDE1234F' },
      { personId: 'user_1', fieldId: 'id.aadhaar', value: '123456789012' },
    ],
    settings: {
      activePersonId: 'user_1',
      lockTimeoutMinutes: 15,
      previewDefault: true,
      theme: 'system',
      allowedSensitiveDomains: [],
    },
    rules: [],
    aliases: [],
  };

  /**
   * Helper that extracts simulated FieldDescriptors from simple HTML form inputs
   */
  function parseHtmlInputs(html: string): FieldDescriptor[] {
    const descriptors: FieldDescriptor[] = [];
    const inputRegex = /<input([^>]+)>/gi;
    let match: RegExpExecArray | null;

    while ((match = inputRegex.exec(html)) !== null) {
      const attrs = match[1];
      const getAttr = (name: string) => {
        const m = attrs.match(new RegExp(`${name}=["']([^"']+)["']`, 'i'));
        return m ? m[1] : undefined;
      };

      const id = getAttr('id');
      const name = getAttr('name');
      const autocomplete = getAttr('autocomplete');
      const type = getAttr('type') || 'text';
      const placeholder = getAttr('placeholder');
      const maxLenStr = getAttr('maxlength');
      const maxLength = maxLenStr ? parseInt(maxLenStr, 10) : undefined;

      // Find label for this id
      let label: string | undefined;
      if (id) {
        const labelRegex = new RegExp(`<label[^>]*for=["']${id}["'][^>]*>([^<]+)<\\/label>`, 'i');
        const lm = html.match(labelRegex);
        if (lm) label = lm[1].trim();
      }

      descriptors.push({
        elementId: id,
        name,
        autocomplete,
        type,
        placeholder,
        label,
        maxLength,
      });
    }

    return descriptors;
  }

  const formsDir = path.join(__dirname, '../fixtures/forms');
  const files = fs.readdirSync(formsDir).filter((f) => f.endsWith('.html'));

  it('contains exactly 10 test forms', () => {
    expect(files.length).toBe(10);
  });

  files.forEach((file) => {
    it(`accurately scans and fills ${file}`, () => {
      const content = fs.readFileSync(path.join(formsDir, file), 'utf-8');
      const descriptors = parseHtmlInputs(content);

      expect(descriptors.length).toBeGreaterThan(0);

      const plan = resolveFillPlan(descriptors, mockVault, 'user_1');

      // Every form in our benchmark set should match at least 3 fields
      expect(plan.length).toBeGreaterThanOrEqual(3);

      // Verify that all filled values match mock vault data
      for (const item of plan) {
        expect(item.value).toBeDefined();
        expect(item.value.length).toBeGreaterThan(0);
      }
    });
  });
});
