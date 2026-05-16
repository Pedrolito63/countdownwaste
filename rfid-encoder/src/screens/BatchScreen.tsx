import React, { useState, useRef, useCallback, useEffect } from 'react';
import { View, StyleSheet, FlatList, Vibration, NativeEventEmitter, NativeModules } from 'react-native';
import { Text, Surface, Button, TextInput, ProgressBar } from 'react-native-paper';
import { useEncoderStore } from '../store/useEncoderStore';
import { DatabaseService } from '../services/DatabaseService';
import { RFIDService } from '../services/RFIDService';
import { encodeEPC, encodeUserMemory } from '../services/EPCService';
import { TagStatusBadge } from '../components/TagStatusBadge';
import { COLORS } from '../theme/theme';

interface BatchEntry {
  serial: number;
  epc: string;
  status: 'pending' | 'success' | 'error';
  error?: string;
}

export function BatchScreen() {
  const { formData, nextSerial, setNextSerial, incrementSerial } = useEncoderStore();

  const [target, setTarget] = useState('10');
  const [isRunning, setIsRunning] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [entries, setEntries] = useState<BatchEntry[]>([]);
  const [startTime, setStartTime] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const isCancelled = useRef(false);
  const pauseRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const successCount = entries.filter(e => e.status === 'success').length;
  const errorCount = entries.filter(e => e.status === 'error').length;
  const targetNum = parseInt(target, 10) || 10;
  const progress = entries.length / targetNum;
  const tagsPerMin = elapsed > 0 ? Math.round((successCount / elapsed) * 60) : 0;

  function stopTimer() {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
  }

  const startBatch = useCallback(async () => {
    isCancelled.current = false;
    pauseRef.current = false;
    setEntries([]);
    setIsRunning(true);
    setIsPaused(false);
    const t0 = Date.now();
    setStartTime(t0);
    timerRef.current = setInterval(() => setElapsed(Math.floor((Date.now() - t0) / 1000)), 1000);

    let currentSerial = nextSerial;

    for (let i = 0; i < targetNum; i++) {
      if (isCancelled.current) break;

      while (pauseRef.current && !isCancelled.current) {
        await new Promise(r => setTimeout(r, 200));
      }
      if (isCancelled.current) break;

      const epc = encodeEPC({
        companyPrefix: formData.companyPrefix,
        itemRef: formData.sku.replace(/\D/g, '').substring(0, 6).padStart(6, '0'),
        serial: currentSerial,
      });
      const mem = encodeUserMemory({
        expiryDate: formData.expiryDate,
        lotNumber: formData.lotNumber,
        trackt00Id: formData.trackt00Id,
      });

      const entry: BatchEntry = { serial: currentSerial, epc, status: 'pending' };
      setEntries(prev => [entry, ...prev]);

      try {
        const result = await RFIDService.writeTag(epc, mem);
        if (!result.success) throw new Error(result.error ?? 'Write failed');

        await DatabaseService.insertEncoding({
          epc, userMemoryHex: mem,
          productName: formData.productName,
          sku: formData.sku,
          expiryDate: formData.expiryDate.toISOString().split('T')[0],
          lotNumber: formData.lotNumber,
          trackt00Id: formData.trackt00Id,
          serial: currentSerial,
          encodedAt: new Date().toISOString(),
          verified: false,
        });

        Vibration.vibrate(40);
        setEntries(prev => prev.map(e => e.serial === currentSerial ? { ...e, status: 'success' } : e));
      } catch (err: any) {
        Vibration.vibrate([0, 80, 80, 80]);
        setEntries(prev => prev.map(e => e.serial === currentSerial ? { ...e, status: 'error', error: err.message } : e));
      }

      currentSerial++;
      incrementSerial();
    }

    stopTimer();
    setIsRunning(false);
    setNextSerial(currentSerial);
  }, [formData, nextSerial, targetNum, incrementSerial, setNextSerial]);

  useEffect(() => {
    if (!RFIDService.isInMockMode()) {
      const emitter = new NativeEventEmitter(NativeModules.ZebraRfid);
      const sub = emitter.addListener('ZebraRfidTrigger', (event: { type: string }) => {
        if (event.type === 'TRIGGER_DOWN' && !isRunning) startBatch();
      });
      return () => sub.remove();
    }
  }, [startBatch, isRunning]);

  useEffect(() => () => stopTimer(), []);

  function togglePause() {
    pauseRef.current = !pauseRef.current;
    setIsPaused(pauseRef.current);
  }

  function cancel() {
    isCancelled.current = true;
    pauseRef.current = false;
    setIsPaused(false);
    setIsRunning(false);
    stopTimer();
  }

  const formatTime = (s: number) => `${Math.floor(s / 60)}m ${s % 60}s`;

  return (
    <View style={styles.root}>
      {!isRunning && entries.length === 0 && (
        <Surface style={styles.setupCard}>
          <Text style={styles.sectionTitle}>Configuration du lot</Text>
          <TextInput
            label="Produit"
            value={formData.productName || formData.sku}
            editable={false}
            mode="outlined"
            style={styles.input}
            outlineColor={COLORS.border}
          />
          <TextInput
            label="Nombre de tags à encoder"
            value={target}
            onChangeText={setTarget}
            keyboardType="numeric"
            mode="outlined"
            style={styles.input}
            outlineColor={COLORS.border}
            activeOutlineColor={COLORS.primary}
          />
          <TextInput
            label="Série de départ"
            value={String(nextSerial)}
            editable={false}
            mode="outlined"
            style={styles.input}
            outlineColor={COLORS.border}
          />
          <Button mode="contained" onPress={startBatch} style={styles.startBtn} labelStyle={styles.startBtnLabel}>
            DÉMARRER LE LOT
          </Button>
        </Surface>
      )}

      {(isRunning || entries.length > 0) && (
        <>
          <Surface style={styles.progressCard}>
            <View style={styles.progressHeader}>
              <TagStatusBadge status={isRunning ? 'encoding' : 'success'} />
              <Text style={styles.progressFraction}>
                {successCount}/{targetNum}
              </Text>
            </View>

            <ProgressBar
              progress={Math.min(progress, 1)}
              color={COLORS.primary}
              style={styles.progressBar}
            />

            <View style={styles.statsRow}>
              <Stat label="Succès" value={successCount} color={COLORS.success} />
              <Stat label="Erreurs" value={errorCount} color={COLORS.error} />
              <Stat label="Durée" value={formatTime(elapsed)} color={COLORS.secondary} />
              <Stat label="Tags/min" value={tagsPerMin} color={COLORS.onSurface} />
            </View>

            <View style={styles.controls}>
              {isRunning && (
                <Button
                  mode="outlined"
                  onPress={togglePause}
                  style={styles.ctrlBtn}
                  textColor={isPaused ? COLORS.primary : COLORS.warning}
                >
                  {isPaused ? 'Reprendre' : 'Pause'}
                </Button>
              )}
              <Button mode="outlined" onPress={cancel} style={styles.ctrlBtn} textColor={COLORS.error}>
                Arrêter
              </Button>
              {!isRunning && (
                <Button mode="contained" onPress={() => { setEntries([]); }} style={styles.ctrlBtn}>
                  Nouveau lot
                </Button>
              )}
            </View>
          </Surface>

          <FlatList
            data={entries}
            keyExtractor={item => String(item.serial)}
            contentContainerStyle={styles.list}
            renderItem={({ item }) => (
              <View style={styles.entryRow}>
                <Text style={styles.entryStatus}>
                  {item.status === 'success' ? '✓' : item.status === 'error' ? '✗' : '…'}
                </Text>
                <View style={styles.entryInfo}>
                  <Text style={styles.entrySerial}>Série #{item.serial}</Text>
                  <Text style={styles.entryEpc} numberOfLines={1}>{item.epc}</Text>
                  {item.error && <Text style={styles.entryError}>{item.error}</Text>}
                </View>
              </View>
            )}
          />
        </>
      )}
    </View>
  );
}

function Stat({ label, value, color }: { label: string; value: string | number; color: string }) {
  return (
    <View style={{ alignItems: 'center' }}>
      <Text style={{ color, fontSize: 20, fontWeight: '700' }}>{value}</Text>
      <Text style={{ color: COLORS.onSurfaceVariant, fontSize: 10, textTransform: 'uppercase', letterSpacing: 1 }}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  setupCard: { margin: 16, padding: 16, borderRadius: 12, backgroundColor: COLORS.surface, gap: 8 },
  sectionTitle: { fontSize: 11, color: COLORS.onSurfaceVariant, textTransform: 'uppercase', letterSpacing: 1.5, marginBottom: 4 },
  input: { backgroundColor: COLORS.surfaceVariant },
  startBtn: { borderRadius: 10, backgroundColor: COLORS.primary, marginTop: 8 },
  startBtnLabel: { fontSize: 16, fontWeight: '700', color: '#000', paddingVertical: 4 },
  progressCard: { margin: 16, marginBottom: 8, padding: 16, borderRadius: 12, backgroundColor: COLORS.surface, gap: 12 },
  progressHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  progressFraction: { fontSize: 28, fontWeight: '800', color: COLORS.primary },
  progressBar: { height: 8, borderRadius: 4 },
  statsRow: { flexDirection: 'row', justifyContent: 'space-around' },
  controls: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  ctrlBtn: { flex: 1 },
  list: { paddingHorizontal: 16, paddingBottom: 20, gap: 6 },
  entryRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.surface, borderRadius: 8, padding: 10, gap: 10 },
  entryStatus: { fontSize: 18, width: 24, textAlign: 'center', color: COLORS.primary },
  entryInfo: { flex: 1 },
  entrySerial: { fontSize: 13, fontWeight: '600', color: COLORS.onSurface },
  entryEpc: { fontSize: 11, fontFamily: 'monospace', color: COLORS.monospace },
  entryError: { fontSize: 11, color: COLORS.error, marginTop: 2 },
});
