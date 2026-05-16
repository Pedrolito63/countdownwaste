import { create } from 'zustand';
import { EncodingRecord } from '../services/DatabaseService';

export type ReaderStatus = 'disconnected' | 'connecting' | 'connected' | 'error';
export type EncodeStatus = 'idle' | 'ready' | 'encoding' | 'success' | 'error';

interface ProductFormData {
  productName: string;
  sku: string;
  expiryDate: Date;
  lotNumber: string;
  trackt00Id: string;
  companyPrefix: string;
}

interface EncoderState {
  readerStatus: ReaderStatus;
  encodeStatus: EncodeStatus;
  lastError: string | null;
  currentEPC: string | null;
  currentUserMemory: string | null;
  lastEncodedRecord: EncodingRecord | null;
  recentEncodings: EncodingRecord[];
  todayCount: number;
  monthCount: number;
  totalCount: number;
  isBatchMode: boolean;
  batchTarget: number;
  batchProgress: number;
  batchPaused: boolean;
  formData: ProductFormData;
  nextSerial: number;

  setReaderStatus: (status: ReaderStatus) => void;
  setEncodeStatus: (status: EncodeStatus) => void;
  setError: (error: string | null) => void;
  setCurrentEPC: (epc: string | null) => void;
  setCurrentUserMemory: (mem: string | null) => void;
  setLastEncodedRecord: (record: EncodingRecord | null) => void;
  setRecentEncodings: (records: EncodingRecord[]) => void;
  setStats: (today: number, month: number, total: number) => void;
  setBatchMode: (active: boolean, target?: number) => void;
  incrementBatchProgress: () => void;
  setBatchPaused: (paused: boolean) => void;
  resetBatch: () => void;
  updateFormData: (data: Partial<ProductFormData>) => void;
  setNextSerial: (serial: number) => void;
  incrementSerial: () => void;
}

export const useEncoderStore = create<EncoderState>((set, get) => ({
  readerStatus: 'disconnected',
  encodeStatus: 'idle',
  lastError: null,
  currentEPC: null,
  currentUserMemory: null,
  lastEncodedRecord: null,
  recentEncodings: [],
  todayCount: 0,
  monthCount: 0,
  totalCount: 0,
  isBatchMode: false,
  batchTarget: 10,
  batchProgress: 0,
  batchPaused: false,
  nextSerial: 1,
  formData: {
    productName: '',
    sku: '',
    expiryDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    lotNumber: '',
    trackt00Id: '',
    companyPrefix: '0000000',
  },

  setReaderStatus: status => set({ readerStatus: status }),
  setEncodeStatus: status => set({ encodeStatus: status }),
  setError: error => set({ lastError: error }),
  setCurrentEPC: epc => set({ currentEPC: epc }),
  setCurrentUserMemory: mem => set({ currentUserMemory: mem }),
  setLastEncodedRecord: record => set({ lastEncodedRecord: record }),
  setRecentEncodings: records => set({ recentEncodings: records }),
  setStats: (today, month, total) => set({ todayCount: today, monthCount: month, totalCount: total }),
  setBatchMode: (active, target = 10) => set({ isBatchMode: active, batchTarget: target, batchProgress: 0, batchPaused: false }),
  incrementBatchProgress: () => set(s => ({ batchProgress: s.batchProgress + 1 })),
  setBatchPaused: paused => set({ batchPaused: paused }),
  resetBatch: () => set({ isBatchMode: false, batchProgress: 0, batchPaused: false }),
  updateFormData: data => set(s => ({ formData: { ...s.formData, ...data } })),
  setNextSerial: serial => set({ nextSerial: serial }),
  incrementSerial: () => set(s => ({ nextSerial: s.nextSerial + 1 })),
}));
