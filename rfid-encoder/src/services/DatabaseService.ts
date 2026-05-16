import SQLite, { SQLiteDatabase } from 'react-native-sqlite-storage';

SQLite.enablePromise(true);

export interface EncodingRecord {
  id?: number;
  epc: string;
  userMemoryHex: string;
  productName: string;
  sku: string;
  expiryDate: string;
  lotNumber: string;
  trackt00Id: string;
  serial: number;
  encodedAt: string;
  verified: boolean;
}

class DatabaseServiceClass {
  private db: SQLiteDatabase | null = null;

  async init(): Promise<void> {
    this.db = await SQLite.openDatabase({ name: 'trackt00_rfid.db', location: 'default' });
    await this.createTables();
  }

  private async createTables(): Promise<void> {
    if (!this.db) throw new Error('DB not initialized');
    await this.db.executeSql(`
      CREATE TABLE IF NOT EXISTS encodings (
        id           INTEGER PRIMARY KEY AUTOINCREMENT,
        epc          TEXT NOT NULL UNIQUE,
        user_memory  TEXT NOT NULL,
        product_name TEXT NOT NULL,
        sku          TEXT NOT NULL,
        expiry_date  TEXT NOT NULL,
        lot_number   TEXT NOT NULL,
        trackt00_id  TEXT NOT NULL,
        serial       INTEGER NOT NULL,
        encoded_at   TEXT NOT NULL,
        verified     INTEGER DEFAULT 0
      )
    `);
  }

  async insertEncoding(record: Omit<EncodingRecord, 'id'>): Promise<number> {
    if (!this.db) throw new Error('DB not initialized');
    const [result] = await this.db.executeSql(
      `INSERT INTO encodings
         (epc, user_memory, product_name, sku, expiry_date, lot_number, trackt00_id, serial, encoded_at, verified)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        record.epc,
        record.userMemoryHex,
        record.productName,
        record.sku,
        record.expiryDate,
        record.lotNumber,
        record.trackt00Id,
        record.serial,
        record.encodedAt,
        record.verified ? 1 : 0,
      ],
    );
    return result.insertId;
  }

  async markVerified(epc: string): Promise<void> {
    if (!this.db) throw new Error('DB not initialized');
    await this.db.executeSql('UPDATE encodings SET verified = 1 WHERE epc = ?', [epc]);
  }

  async findByEPC(epc: string): Promise<EncodingRecord | null> {
    if (!this.db) throw new Error('DB not initialized');
    const [result] = await this.db.executeSql('SELECT * FROM encodings WHERE epc = ?', [epc]);
    if (result.rows.length === 0) return null;
    return this.rowToRecord(result.rows.item(0));
  }

  async getRecentEncodings(limit = 50): Promise<EncodingRecord[]> {
    if (!this.db) throw new Error('DB not initialized');
    const [result] = await this.db.executeSql(
      'SELECT * FROM encodings ORDER BY encoded_at DESC LIMIT ?',
      [limit],
    );
    const records: EncodingRecord[] = [];
    for (let i = 0; i < result.rows.length; i++) {
      records.push(this.rowToRecord(result.rows.item(i)));
    }
    return records;
  }

  async getTodayCount(): Promise<number> {
    if (!this.db) throw new Error('DB not initialized');
    const today = new Date().toISOString().split('T')[0];
    const [result] = await this.db.executeSql(
      "SELECT COUNT(*) as cnt FROM encodings WHERE encoded_at LIKE ?",
      [`${today}%`],
    );
    return result.rows.item(0).cnt as number;
  }

  async getMonthCount(): Promise<number> {
    if (!this.db) throw new Error('DB not initialized');
    const month = new Date().toISOString().substring(0, 7);
    const [result] = await this.db.executeSql(
      "SELECT COUNT(*) as cnt FROM encodings WHERE encoded_at LIKE ?",
      [`${month}%`],
    );
    return result.rows.item(0).cnt as number;
  }

  async getTotalCount(): Promise<number> {
    if (!this.db) throw new Error('DB not initialized');
    const [result] = await this.db.executeSql('SELECT COUNT(*) as cnt FROM encodings');
    return result.rows.item(0).cnt as number;
  }

  async deleteEncoding(id: number): Promise<void> {
    if (!this.db) throw new Error('DB not initialized');
    await this.db.executeSql('DELETE FROM encodings WHERE id = ?', [id]);
  }

  async exportCSV(): Promise<string> {
    const records = await this.getRecentEncodings(10000);
    const header = 'EPC,SKU,Product,ExpiryDate,LotNumber,Trackt00ID,Serial,EncodedAt,Verified\n';
    const rows = records.map(r =>
      `${r.epc},${r.sku},"${r.productName}",${r.expiryDate},${r.lotNumber},${r.trackt00Id},${r.serial},${r.encodedAt},${r.verified}`
    ).join('\n');
    return header + rows;
  }

  async getNextSerial(): Promise<number> {
    if (!this.db) throw new Error('DB not initialized');
    const [result] = await this.db.executeSql('SELECT MAX(serial) as max_s FROM encodings');
    const maxSerial = result.rows.item(0).max_s as number | null;
    return (maxSerial ?? 0) + 1;
  }

  private rowToRecord(row: Record<string, unknown>): EncodingRecord {
    return {
      id: row.id as number,
      epc: row.epc as string,
      userMemoryHex: row.user_memory as string,
      productName: row.product_name as string,
      sku: row.sku as string,
      expiryDate: row.expiry_date as string,
      lotNumber: row.lot_number as string,
      trackt00Id: row.trackt00_id as string,
      serial: row.serial as number,
      encodedAt: row.encoded_at as string,
      verified: (row.verified as number) === 1,
    };
  }
}

export const DatabaseService = new DatabaseServiceClass();
