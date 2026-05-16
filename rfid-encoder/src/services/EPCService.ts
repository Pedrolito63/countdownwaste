/**
 * SGTIN-96 EPC encoding service following GS1 EPC Tag Data Standard.
 *
 * SGTIN-96 bit layout (96 bits total):
 *   Header   [7:0]   = 0x30 (00110000)
 *   Filter   [10:8]  = 3 bits  (001 = POS item)
 *   Partition[13:11] = 3 bits  (determines split between company prefix and item ref)
 *   Company  varies  based on partition
 *   ItemRef  varies  based on partition
 *   Serial   [37:0]  = 38 bits
 *
 * Partition 5: 31-bit company prefix (up to 7 digits), 10-bit item ref (up to 3 digits)
 */

interface SGTINParams {
  companyPrefix: string;
  itemRef: string;
  serial: number;
  filter?: number;
}

interface UserMemoryParams {
  expiryDate: Date;
  lotNumber: string;
  trackt00Id: string;
}

interface DecodedEPC {
  header: string;
  filter: number;
  partition: number;
  companyPrefix: string;
  itemRef: string;
  serial: number;
}

interface DecodedUserMemory {
  expiryDate: string;
  lotNumber: string;
  trackt00Id: string;
}

const PARTITION_TABLE: Record<number, { companyBits: number; itemBits: number; companyDigits: number; itemDigits: number }> = {
  0: { companyBits: 40, itemBits: 4,  companyDigits: 12, itemDigits: 1 },
  1: { companyBits: 37, itemBits: 7,  companyDigits: 11, itemDigits: 2 },
  2: { companyBits: 34, itemBits: 10, companyDigits: 10, itemDigits: 3 },
  3: { companyBits: 30, itemBits: 14, companyDigits: 9,  itemDigits: 4 },
  4: { companyBits: 27, itemBits: 17, companyDigits: 8,  itemDigits: 5 },
  5: { companyBits: 24, itemBits: 20, companyDigits: 7,  itemDigits: 6 },
  6: { companyBits: 20, itemBits: 24, companyDigits: 6,  itemDigits: 7 },
};

function detectPartition(companyPrefix: string): number {
  const digits = companyPrefix.replace(/\D/g, '').length;
  for (const [part, info] of Object.entries(PARTITION_TABLE)) {
    if (info.companyDigits === digits) return Number(part);
  }
  return 5;
}

export function encodeEPC(params: SGTINParams): string {
  const { companyPrefix, itemRef, serial, filter = 1 } = params;

  const partition = detectPartition(companyPrefix);
  const { companyBits, itemBits } = PARTITION_TABLE[partition];

  const companyNum = BigInt(companyPrefix.replace(/\D/g, ''));
  const itemNum = BigInt(itemRef.replace(/\D/g, ''));
  const serialNum = BigInt(serial);

  // Assemble 96-bit value using BigInt arithmetic
  let epc = BigInt(0x30); // Header
  epc = (epc << BigInt(3)) | BigInt(filter & 0x7);     // Filter (3 bits)
  epc = (epc << BigInt(3)) | BigInt(partition & 0x7);  // Partition (3 bits)
  epc = (epc << BigInt(companyBits)) | companyNum;      // Company prefix
  epc = (epc << BigInt(itemBits)) | itemNum;            // Item reference
  epc = (epc << BigInt(38)) | serialNum;                // Serial (38 bits)

  return epc.toString(16).toUpperCase().padStart(24, '0');
}

export function decodeEPC(hexEPC: string): DecodedEPC {
  const cleaned = hexEPC.replace(/\s/g, '').padStart(24, '0');
  let epc = BigInt('0x' + cleaned);

  const serial = Number(epc & BigInt(0x3FFFFFFFFF));
  epc >>= BigInt(38);

  const partitionVal = Number((epc >> BigInt(44)) & BigInt(0x7));
  const { companyBits, itemBits } = PARTITION_TABLE[partitionVal] ?? PARTITION_TABLE[5];

  const itemRef = Number(epc & ((BigInt(1) << BigInt(itemBits)) - BigInt(1)));
  epc >>= BigInt(itemBits);
  const companyNum = Number(epc & ((BigInt(1) << BigInt(companyBits)) - BigInt(1)));
  epc >>= BigInt(companyBits);

  const partition = Number(epc & BigInt(0x7));
  epc >>= BigInt(3);
  const filter = Number(epc & BigInt(0x7));
  epc >>= BigInt(3);
  const header = epc.toString(16).toUpperCase().padStart(2, '0');

  return {
    header: `0x${header}`,
    filter,
    partition,
    companyPrefix: String(companyNum).padStart(PARTITION_TABLE[partition]?.companyDigits ?? 7, '0'),
    itemRef: String(itemRef).padStart(PARTITION_TABLE[partition]?.itemDigits ?? 6, '0'),
    serial,
  };
}

/**
 * User Memory Bank encoding:
 * [0..3]  Expiry date   YYYYMMDD as ASCII (8 bytes / 4 words)
 * [4..5]  Lot number    up to 4 ASCII chars (4 bytes / 2 words)
 * [6..7]  Trackt00 ID   up to 4 ASCII chars (4 bytes / 2 words)
 */
export function encodeUserMemory(params: UserMemoryParams): string {
  const { expiryDate, lotNumber, trackt00Id } = params;

  const yyyy = expiryDate.getFullYear();
  const mm = String(expiryDate.getMonth() + 1).padStart(2, '0');
  const dd = String(expiryDate.getDate()).padStart(2, '0');
  const dateStr = `${yyyy}${mm}${dd}`;

  const lotPadded = lotNumber.substring(0, 4).padEnd(4, '\0');
  const idPadded = trackt00Id.substring(0, 4).padEnd(4, '\0');

  const combined = dateStr + lotPadded + idPadded;
  return combined.split('').map(c => c.charCodeAt(0).toString(16).padStart(2, '0')).join('').toUpperCase();
}

export function decodeUserMemory(hexMem: string): DecodedUserMemory {
  const bytes: number[] = [];
  for (let i = 0; i < hexMem.length; i += 2) {
    bytes.push(parseInt(hexMem.substring(i, i + 2), 16));
  }

  const dateStr = bytes.slice(0, 8).map(b => String.fromCharCode(b)).join('');
  const lotStr = bytes.slice(8, 12).map(b => b ? String.fromCharCode(b) : '').join('').trim();
  const idStr = bytes.slice(12, 16).map(b => b ? String.fromCharCode(b) : '').join('').trim();

  const year = dateStr.substring(0, 4);
  const month = dateStr.substring(4, 6);
  const day = dateStr.substring(6, 8);

  return {
    expiryDate: `${year}-${month}-${day}`,
    lotNumber: lotStr,
    trackt00Id: idStr,
  };
}

export function generateSerial(prefix = 'TK', counter: number): number {
  const timestamp = Date.now() % 100000;
  return (counter * 100000 + timestamp) % (2 ** 38);
}

export function validateEPCHex(hex: string): boolean {
  return /^[0-9A-Fa-f]{24}$/.test(hex.replace(/\s/g, ''));
}
