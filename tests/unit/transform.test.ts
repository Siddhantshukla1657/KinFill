import { describe, it, expect } from 'vitest';
import {
  transformName,
  transformPhone,
  composeSingleLineAddress,
  splitAddressLine,
  transformDate,
  calculateAge,
  applyCasing,
} from '../../src/core/transform';

describe('Transform Engine', () => {
  describe('Name Transformation', () => {
    it('composes full name with middle name', () => {
      const res = transformName({ first: 'Siddhant', middle: 'Kumar', last: 'Shukla' }, 'full');
      expect(res.value).toBe('Siddhant Kumar Shukla');
    });

    it('composes full name without extra spaces when middle name is empty', () => {
      const res = transformName({ first: 'Siddhant', last: 'Shukla' }, 'full');
      expect(res.value).toBe('Siddhant Shukla');
    });

    it('formats first_last and last_first', () => {
      expect(transformName({ first: 'Rahul', last: 'Dravid' }, 'first_last').value).toBe('Rahul Dravid');
      expect(transformName({ first: 'Rahul', last: 'Dravid' }, 'last_first').value).toBe('Dravid, Rahul');
    });

    it('applies uppercase and titlecase casing', () => {
      expect(
        transformName({ first: 'arun', last: 'sharma' }, 'full', 'uppercase').value
      ).toBe('ARUN SHARMA');
      expect(
        transformName({ first: 'priya', last: 'verma' }, 'full', 'titlecase').value
      ).toBe('Priya Verma');
    });

    it('truncates with warning if maxLength exceeded (e.g. IRCTC 16 char max)', () => {
      const res = transformName(
        { first: 'Surendranath', middle: 'Prasad', last: 'Chaturvedi' },
        'full',
        'uppercase',
        16
      );
      expect(res.value.length).toBe(16);
      expect(res.warning).toContain('Value truncated');
    });
  });

  describe('Phone Transformation', () => {
    it('normalizes +91 or leading 0 to 10 digits', () => {
      expect(transformPhone('+91 9876543210', 'digits_10').value).toBe('9876543210');
      expect(transformPhone('09876543210', 'digits_10').value).toBe('9876543210');
      expect(transformPhone('98765-43210', 'digits_10').value).toBe('9876543210');
    });

    it('formats with +91 country prefix', () => {
      expect(transformPhone('9876543210', 'with_plus_91').value).toBe('+919876543210');
    });

    it('respects maxLength 10 by stripping country code', () => {
      const res = transformPhone('+919876543210', 'with_plus_91', 10);
      expect(res.value).toBe('9876543210');
    });
  });

  describe('Address Composition and Splitting', () => {
    it('composes clean single line address omitting empty elements', () => {
      const addr = {
        line1: 'Flat 402, Shanti Heights',
        line2: 'Sector 14',
        city: 'Gurugram',
        state: 'Haryana',
        pincode: '122001',
      };
      const single = composeSingleLineAddress(addr);
      expect(single).toBe('Flat 402, Shanti Heights, Sector 14, Gurugram, Haryana, 122001');
    });

    it('splits long address line honoring word boundary', () => {
      const longAddress = 'B-104 Surya Residency Opp Old Railway Station Civil Lines';
      const split = splitAddressLine(longAddress, 30);
      expect(split.line1.length).toBeLessThanOrEqual(30);
      expect(split.line1).toBe('B-104 Surya Residency Opp Old');
      expect(split.line2).toBe('Railway Station Civil Lines');
    });
  });

  describe('Date Transformation and Age Calculation', () => {
    it('transforms ISO to Indian DD/MM/YYYY and DD-Mon-YYYY', () => {
      expect(transformDate('1998-08-15', 'DD/MM/YYYY').value).toBe('15/08/1998');
      expect(transformDate('1998-08-15', 'DD-Mon-YYYY').value).toBe('15-Aug-1998');
      expect(transformDate('15/08/1998', 'YYYY-MM-DD').value).toBe('1998-08-15');
    });

    it('extracts day, month, year components', () => {
      expect(transformDate('1998-08-15', 'day').value).toBe('15');
      expect(transformDate('1998-08-15', 'month').value).toBe('08');
      expect(transformDate('1998-08-15', 'year').value).toBe('1998');
    });

    it('calculates exact age correctly', () => {
      const fixedAsOf = new Date(2026, 10, 12); // Nov 12, 2026
      expect(calculateAge('2000-11-12', fixedAsOf)).toBe(26);
      expect(calculateAge('2000-11-13', fixedAsOf)).toBe(25); // birthday tomorrow
      expect(calculateAge('2000-11-11', fixedAsOf)).toBe(26); // birthday yesterday
    });
  });
});
