import { describe, it, expect } from 'vitest';
import {
  generateSalt,
  deriveKeyFromPassphrase,
  encryptData,
  decryptData,
  exportRawKey,
  importRawKey,
  base64ToUint8Array,
} from '../../src/core/vault/crypto';

describe('WebCrypto Vault Crypto Module', () => {
  it('correctly derives a key, encrypts, and decrypts an object', async () => {
    const passphrase = 'SuperSecretMasterPassword123!';
    const salt = generateSalt();
    const key = await deriveKeyFromPassphrase(passphrase, salt);

    const testPayload = {
      user: 'Siddhant',
      aadhaar: '1234-5678-9012',
      pan: 'ABCDE1234F',
      preferences: { seat: 'Lower', meal: 'Veg' },
    };

    const envelope = await encryptData(testPayload, key, salt);

    expect(envelope.version).toBe(1);
    expect(envelope.ciphertext).toBeDefined();
    expect(envelope.checksum).toBeDefined();
    expect(envelope.salt).toBeDefined();
    expect(envelope.iv).toBeDefined();

    // Decrypt with correct key
    const decrypted = await decryptData<typeof testPayload>(envelope, key);
    expect(decrypted).toEqual(testPayload);
  });

  it('fails decryption if passphrase is wrong', async () => {
    const salt = generateSalt();
    const correctKey = await deriveKeyFromPassphrase('correctPassword', salt);
    const wrongKey = await deriveKeyFromPassphrase('wrongPassword', salt);

    const testPayload = { secret: 'top_secret' };
    const envelope = await encryptData(testPayload, correctKey, salt);

    await expect(decryptData(envelope, wrongKey)).rejects.toThrow('Decryption failed');
  });

  it('fails decryption if ciphertext is tampered with (checksum mismatch)', async () => {
    const salt = generateSalt();
    const key = await deriveKeyFromPassphrase('password', salt);
    const envelope = await encryptData({ hello: 'world' }, key, salt);

    // Tamper with checksum
    const tamperedEnvelope = { ...envelope, checksum: 'tamperedChecksum==' };
    await expect(decryptData(tamperedEnvelope, key)).rejects.toThrow('Integrity check failed');
  });

  it('can export and import raw key for session storage caching', async () => {
    const salt = generateSalt();
    const originalKey = await deriveKeyFromPassphrase('passphrase', salt);

    const exportedRaw = await exportRawKey(originalKey);
    expect(typeof exportedRaw).toBe('string');
    expect(exportedRaw.length).toBeGreaterThan(0);

    const importedKey = await importRawKey(exportedRaw);
    const payload = { sessionTest: 42 };

    const envelope = await encryptData(payload, originalKey, salt);
    const decryptedWithImported = await decryptData(envelope, importedKey);
    expect(decryptedWithImported).toEqual(payload);
  });
});
