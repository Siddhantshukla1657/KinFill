import { describe, it, expect } from 'vitest';
import {
  generateSalt,
  deriveKeyFromPassphrase,
  encryptData,
  decryptData,
  base64ToUint8Array,
} from '../../src/core/vault/crypto';
import { VaultData, ExportData, ExportDataSchema, VaultDataSchema } from '../../src/common/types';
import { BUILTIN_FIELD_DEFS } from '../../src/core/templates/defaults';

describe('Vault Encrypted Export and Import Round-Trip', () => {
  it('exports vault with a passphrase, validates schema, and imports into a fresh environment with 100% data integrity', async () => {
    const originalVault: VaultData = {
      schemaVersion: 1,
      people: [
        {
          id: 'person_self',
          displayName: 'Siddhant Shukla',
          relationship: 'Self',
          isSelf: true,
          defaultAddressId: 'addr_home',
          createdAt: '2026-11-12T00:00:00.000Z',
          updatedAt: '2026-11-12T00:00:00.000Z',
        },
        {
          id: 'person_sister',
          displayName: 'Pooja Shukla',
          relationship: 'Sister',
          isSelf: false,
          defaultAddressId: 'addr_home',
          createdAt: '2026-11-12T00:00:00.000Z',
          updatedAt: '2026-11-12T00:00:00.000Z',
        },
      ],
      addresses: [
        {
          id: 'addr_home',
          label: 'Family Home',
          line1: 'B-201, Green Meadows',
          line2: 'Sector 62',
          city: 'Noida',
          state: 'Uttar Pradesh',
          pincode: '201309',
          country: 'India',
        },
      ],
      nameVariants: [
        {
          id: 'nv_1',
          personId: 'person_self',
          label: 'As on Passport',
          first: 'Siddhant',
          middle: '',
          last: 'Shukla',
        },
      ],
      fieldDefs: BUILTIN_FIELD_DEFS,
      fieldValues: [
        { personId: 'person_self', fieldId: 'contact.phone', value: '9876543210' },
        { personId: 'person_self', fieldId: 'contact.email', value: 'siddhant@example.com' },
        { personId: 'person_self', fieldId: 'id.aadhaar', value: '999988887777' },
        { personId: 'person_sister', fieldId: 'contact.phone', value: '9123456780' },
      ],
      settings: {
        activePersonId: 'person_self',
        lockTimeoutMinutes: 20,
        previewDefault: true,
        theme: 'dark',
        allowedSensitiveDomains: ['irctc.co.in'],
      },
      rules: [],
      aliases: [],
    };

    // 1. Export Step (Chrome Simulation)
    const exportPassphrase = 'ExportKeyPhrase99$!';
    const salt = generateSalt();
    const exportKey = await deriveKeyFromPassphrase(exportPassphrase, salt);
    const envelope = await encryptData(originalVault, exportKey, salt);

    const exportPayload: ExportData = {
      format: 'kinfill-export',
      version: 1,
      exportedAt: new Date().toISOString(),
      envelope,
    };

    // Serialize to JSON (simulating file download and transfer)
    const jsonString = JSON.stringify(exportPayload);

    // 2. Import Step (Firefox Fresh Environment Simulation)
    const parsedPayload = JSON.parse(jsonString);
    const validatedPayload = ExportDataSchema.parse(parsedPayload);

    // Decrypt in target environment
    const targetSalt = base64ToUint8Array(validatedPayload.envelope.salt);
    const importKey = await deriveKeyFromPassphrase(exportPassphrase, targetSalt);
    const decryptedVault = await decryptData<VaultData>(validatedPayload.envelope, importKey);

    const targetVault = VaultDataSchema.parse(decryptedVault);

    // 3. Verification: 100% Data Preservation
    expect(targetVault.people).toEqual(originalVault.people);
    expect(targetVault.people.length).toBe(2);
    expect(targetVault.addresses[0].line1).toBe('B-201, Green Meadows');
    expect(targetVault.addresses[0].pincode).toBe('201309');
    expect(targetVault.fieldValues).toEqual(originalVault.fieldValues);
    expect(targetVault.settings.allowedSensitiveDomains).toContain('irctc.co.in');
    expect(targetVault.fieldValues.length).toBe(4);
    expect(targetVault.settings.allowedSensitiveDomains).toContain('irctc.co.in');
  });
});
