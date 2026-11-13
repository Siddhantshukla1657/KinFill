/**
 * Regression test for the saveVaultData salt-preservation bug.
 *
 * Before the fix, saveVaultData() called generateSalt() on every write.
 * This produced an envelope whose embedded salt did NOT match the salt used
 * to derive the in-session CryptoKey.  On the next unlock attempt the runtime
 * would call deriveKeyFromPassphrase(passphrase, envelope.salt) — getting a
 * completely different key — causing AES-GCM decryption to fail and
 * unlockVault() to return false even for the correct passphrase.
 *
 * The fix: re-read the existing envelope's salt before every write so that
 * key ↔ salt always stay in sync.
 *
 * This test replicates that exact sequence without touching browser storage by
 * exercising the crypto primitives directly.
 */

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

describe('Vault salt round-trip (regression for saveVaultData bug)', () => {
  it('unlock succeeds after multiple saves that reuse the original salt', async () => {
    const passphrase = 'my-master-phrase-123';

    // --- initializeVault equivalent ---
    const initSalt = generateSalt();
    const initKey = await deriveKeyFromPassphrase(passphrase, initSalt);
    let envelope = await encryptData({ version: 1, data: 'initial' }, initKey, initSalt);

    // Cache raw key (simulating session storage)
    const rawKey = await exportRawKey(initKey);

    // --- saveVaultData equivalent (correct: reuse existing salt) ---
    for (let i = 0; i < 3; i++) {
      const sessionKey = await importRawKey(rawKey);
      const existingSalt = base64ToUint8Array(envelope.salt); // reuse — the fix
      envelope = await encryptData({ version: 1, data: `save-${i}` }, sessionKey, existingSalt);
    }

    // --- unlockVault equivalent: derive key from envelope salt + passphrase ---
    const unlockSalt = base64ToUint8Array(envelope.salt);
    const unlockKey = await deriveKeyFromPassphrase(passphrase, unlockSalt);
    const decrypted = await decryptData<{ version: number; data: string }>(envelope, unlockKey);

    expect(decrypted.data).toBe('save-2');
  });

  it('unlock FAILS when saveVaultData uses a fresh random salt (buggy behaviour)', async () => {
    const passphrase = 'my-master-phrase-123';

    // --- initializeVault equivalent ---
    const initSalt = generateSalt();
    const initKey = await deriveKeyFromPassphrase(passphrase, initSalt);
    let envelope = await encryptData({ version: 1, data: 'initial' }, initKey, initSalt);

    const rawKey = await exportRawKey(initKey);

    // --- saveVaultData BUGGY: generate a new random salt on every save ---
    const sessionKey = await importRawKey(rawKey);
    const newRandomSalt = generateSalt(); // <-- the old, broken behaviour
    envelope = await encryptData({ version: 1, data: 'after-save' }, sessionKey, newRandomSalt);

    // --- unlockVault: now envelope.salt does NOT match the passphrase-derived key ---
    const unlockSalt = base64ToUint8Array(envelope.salt); // different random salt
    const unlockKey = await deriveKeyFromPassphrase(passphrase, unlockSalt); // wrong key
    await expect(
      decryptData(envelope, unlockKey)
    ).rejects.toThrow('Decryption failed');
  });
});
