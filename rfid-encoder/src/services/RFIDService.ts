import { NativeModules, NativeEventEmitter, Platform } from 'react-native';

const { RFIDModule } = NativeModules;

export interface TagReadEvent {
  epc: string;
  rssi: number;
  seenCount: number;
  timestamp: number;
}

export interface WriteResult {
  epc: string;
  success: boolean;
  error?: string;
}

export interface ReadResult {
  epc: string;
  epcMemory: string;
  userMemory: string;
  rssi: number;
}

type RFIDEventType =
  | 'rfid:tagRead'
  | 'rfid:writeSuccess'
  | 'rfid:writeError'
  | 'rfid:readerConnected'
  | 'rfid:readerDisconnected'
  | 'rfid:triggerPressed'
  | 'rfid:triggerReleased';

type EventCallback<T = unknown> = (data: T) => void;

class RFIDServiceClass {
  private emitter: NativeEventEmitter | null = null;
  private listeners: Map<string, ReturnType<NativeEventEmitter['addListener']>> = new Map();
  private isConnected = false;
  private isMockMode = false;

  constructor() {
    if (Platform.OS === 'android' && RFIDModule) {
      this.emitter = new NativeEventEmitter(RFIDModule);
    } else {
      console.warn('[RFIDService] Native module not available — running in mock mode');
      this.isMockMode = true;
    }
  }

  async connect(): Promise<void> {
    if (this.isMockMode) {
      this.isConnected = true;
      return Promise.resolve();
    }
    await RFIDModule.connect();
    this.isConnected = true;
  }

  async disconnect(): Promise<void> {
    if (this.isMockMode) {
      this.isConnected = false;
      return Promise.resolve();
    }
    await RFIDModule.disconnect();
    this.isConnected = false;
  }

  async startInventory(): Promise<void> {
    if (this.isMockMode) {
      this.simulateMockTagRead();
      return;
    }
    return RFIDModule.startInventory();
  }

  async stopInventory(): Promise<void> {
    if (this.isMockMode) return;
    return RFIDModule.stopInventory();
  }

  async writeTag(epcHex: string, userMemoryHex: string): Promise<WriteResult> {
    if (this.isMockMode) {
      await new Promise(r => setTimeout(r, 800));
      return { epc: epcHex, success: true };
    }
    return RFIDModule.writeTag(epcHex, userMemoryHex);
  }

  async readTag(epc: string): Promise<ReadResult> {
    if (this.isMockMode) {
      await new Promise(r => setTimeout(r, 400));
      return {
        epc,
        epcMemory: epc,
        userMemory: '3230323630313031544B303131323334',
        rssi: -65,
      };
    }
    return RFIDModule.readTag(epc);
  }

  on<T = unknown>(event: RFIDEventType, callback: EventCallback<T>): void {
    if (this.isMockMode) return;
    if (!this.emitter) return;

    this.off(event);
    const sub = this.emitter.addListener(event, callback as EventCallback);
    this.listeners.set(event, sub);
  }

  off(event: RFIDEventType): void {
    const existing = this.listeners.get(event);
    if (existing) {
      existing.remove();
      this.listeners.delete(event);
    }
  }

  removeAllListeners(): void {
    this.listeners.forEach(sub => sub.remove());
    this.listeners.clear();
  }

  getConnectionStatus(): boolean {
    return this.isConnected;
  }

  isInMockMode(): boolean {
    return this.isMockMode;
  }

  private simulateMockTagRead(): void {
    setTimeout(() => {
      const fakeTag: TagReadEvent = {
        epc: '3074257BF7194E4000001A85',
        rssi: -58,
        seenCount: 1,
        timestamp: Date.now(),
      };
      console.log('[MOCK] Tag read:', fakeTag);
    }, 500);
  }
}

export const RFIDService = new RFIDServiceClass();
