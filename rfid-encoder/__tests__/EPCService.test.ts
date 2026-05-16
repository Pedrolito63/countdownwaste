import {
  encodeEPC,
  decodeEPC,
  encodeUserMemory,
  decodeUserMemory,
  validateEPCHex,
} from '../src/services/EPCService';

describe('EPCService — SGTIN-96 encoding', () => {
  describe('encodeEPC', () => {
    it('produces a 24-char hex string', () => {
      const epc = encodeEPC({ companyPrefix: '0614141', itemRef: '812345', serial: 1 });
      expect(epc).toHaveLength(24);
      expect(/^[0-9A-F]{24}$/.test(epc)).toBe(true);
    });

    it('header byte is always 0x30 (SGTIN-96)', () => {
      const epc = encodeEPC({ companyPrefix: '0614141', itemRef: '812345', serial: 42 });
      expect(epc.substring(0, 2)).toBe('30');
    });

    it('serial increments produce different EPCs', () => {
      const epc1 = encodeEPC({ companyPrefix: '0614141', itemRef: '812345', serial: 1 });
      const epc2 = encodeEPC({ companyPrefix: '0614141', itemRef: '812345', serial: 2 });
      expect(epc1).not.toBe(epc2);
    });

    it('different item refs produce different EPCs', () => {
      const epc1 = encodeEPC({ companyPrefix: '0614141', itemRef: '000001', serial: 1 });
      const epc2 = encodeEPC({ companyPrefix: '0614141', itemRef: '000002', serial: 1 });
      expect(epc1).not.toBe(epc2);
    });
  });

  describe('decodeEPC', () => {
    it('round-trips correctly for partition 5', () => {
      const params = { companyPrefix: '0614141', itemRef: '812345', serial: 1234 };
      const epc = encodeEPC(params);
      const decoded = decodeEPC(epc);
      expect(decoded.serial).toBe(params.serial);
      expect(decoded.companyPrefix).toBe(params.companyPrefix);
    });
  });

  describe('validateEPCHex', () => {
    it('accepts a valid 24-char hex string', () => {
      expect(validateEPCHex('3074257BF7194E4000001A85')).toBe(true);
    });

    it('rejects strings of wrong length', () => {
      expect(validateEPCHex('3074257BF7')).toBe(false);
    });

    it('rejects non-hex characters', () => {
      expect(validateEPCHex('GGGG0000000000000000000G')).toBe(false);
    });
  });
});

describe('EPCService — User Memory encoding', () => {
  const testDate = new Date(2026, 0, 31); // Jan 31 2026

  it('produces a 32-char hex string', () => {
    const hex = encodeUserMemory({ expiryDate: testDate, lotNumber: 'AB12', trackt00Id: 'TK01' });
    expect(hex).toHaveLength(32);
  });

  it('round-trips expiry date', () => {
    const hex = encodeUserMemory({ expiryDate: testDate, lotNumber: 'LOT1', trackt00Id: 'TK01' });
    const decoded = decodeUserMemory(hex);
    expect(decoded.expiryDate).toBe('2026-01-31');
  });

  it('round-trips lot number', () => {
    const hex = encodeUserMemory({ expiryDate: testDate, lotNumber: 'AB12', trackt00Id: 'TK01' });
    const decoded = decodeUserMemory(hex);
    expect(decoded.lotNumber).toBe('AB12');
  });

  it('round-trips trackt00 id', () => {
    const hex = encodeUserMemory({ expiryDate: testDate, lotNumber: 'AB12', trackt00Id: 'TK01' });
    const decoded = decodeUserMemory(hex);
    expect(decoded.trackt00Id).toBe('TK01');
  });

  it('truncates lot number to 4 chars', () => {
    const hex = encodeUserMemory({ expiryDate: testDate, lotNumber: 'TOOLONGSTR', trackt00Id: 'TK01' });
    const decoded = decodeUserMemory(hex);
    expect(decoded.lotNumber.length).toBeLessThanOrEqual(4);
  });
});
