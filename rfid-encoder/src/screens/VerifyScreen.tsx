import React, { useState, useCallback, useEffect } from 'react';
import { View, StyleSheet, Vibration, NativeEventEmitter, NativeModules } from 'react-native';
import { Text, Surface, Button } from 'react-native-paper';
import { RFIDService } from '../services/RFIDService';
import { DatabaseService } from '../services/DatabaseService';
import { decodeEPC, decodeUserMemory, validateEPCHex } from '../services/EPCService';
import { COLORS } from '../theme/theme';
import { TagStatusBadge } from '../components/TagStatusBadge';
import { EPCDisplay } from '../components/EPCDisplay';
import type { TagReadEvent } from '../services/RFIDService';

type VerifyResult = 'unknown' | 'valid' | 'warning' | 'invalid';

interface TagVerification {
  epc: string;
  epcMemory: string;
  userMemory: string;
  rssi: number;
  decodedUser?: ReturnType<typeof decodeUserMemory>;
  dbRecord?: Awaited<ReturnType<typeof DatabaseService.findByEPC>>;
  result: VerifyResult;
  resultLabel: string;
}

export function VerifyScreen() {
  const [status, setStatus] = useState<'idle' | 'verifying' | 'done' | 'error'>('idle');
  const [verification, setVerification] = useState<TagVerification | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);

  const doVerify = useCallback(async () => {
    setStatus('verifying');
    setLastError(null);
    setVerification(null);

    try {
      await RFIDService.startInventory();

      await new Promise(resolve => setTimeout(resolve, 600));

      const firstTag = await RFIDService.readTag('');

      if (!firstTag || !firstTag.epc) {
        throw new Error('Aucun tag détecté');
      }

      const { epc, userMemory, rssi } = firstTag;

      let decodedUser: ReturnType<typeof decodeUserMemory> | undefined;
      let result: VerifyResult = 'invalid';
      let resultLabel = 'Tag inconnu ou invalide';

      try {
        decodedUser = decodeUserMemory(userMemory);
        result = 'valid';
        resultLabel = 'Tag Trackt00 valide';
      } catch {
        result = 'warning';
        resultLabel = 'Mémoire user illisible';
      }

      const dbRecord = await DatabaseService.findByEPC(epc);
      if (!dbRecord && result === 'valid') {
        result = 'warning';
        resultLabel = 'Tag valide mais non répertorié localement';
      } else if (dbRecord) {
        await DatabaseService.markVerified(epc);
        resultLabel = 'Tag Trackt00 vérifié ✓';
      }

      Vibration.vibrate(result === 'valid' ? 60 : [0, 100, 100, 100]);

      setVerification({ epc, epcMemory: epc, userMemory, rssi, decodedUser, dbRecord, result, resultLabel });
      setStatus('done');
      await RFIDService.stopInventory();
    } catch (e: any) {
      setLastError(e.message);
      setStatus('error');
      await RFIDService.stopInventory().catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (!RFIDService.isInMockMode()) {
      const emitter = new NativeEventEmitter(NativeModules.ZebraRfid);
      const sub = emitter.addListener('ZebraRfidTrigger', (event: { type: string }) => {
        if (event.type === 'TRIGGER_DOWN' && status === 'idle') doVerify();
      });
      return () => sub.remove();
    }
  }, [doVerify, status]);

  const resultColors: Record<VerifyResult, string> = {
    unknown: COLORS.onSurfaceVariant,
    valid: COLORS.success,
    warning: COLORS.warning,
    invalid: COLORS.error,
  };

  return (
    <View style={styles.root}>
      {status === 'idle' && (
        <Surface style={styles.promptCard}>
          <Text style={styles.promptIcon}>📡</Text>
          <Text style={styles.promptTitle}>Vérification de tag</Text>
          <Text style={styles.promptText}>
            Visez le tag RFID et appuyez sur le trigger ou le bouton ci-dessous
          </Text>
          <Button mode="contained" onPress={doVerify} style={styles.btn} labelStyle={styles.btnLabel}>
            LIRE LE TAG
          </Button>
        </Surface>
      )}

      {status === 'verifying' && (
        <Surface style={styles.promptCard}>
          <TagStatusBadge status="verifying" />
          <Text style={styles.promptText}>Lecture en cours…</Text>
        </Surface>
      )}

      {status === 'done' && verification && (
        <View style={styles.results}>
          <Surface style={[styles.resultBanner, { borderColor: resultColors[verification.result] }]}>
            <Text style={[styles.resultText, { color: resultColors[verification.result] }]}>
              {verification.resultLabel}
            </Text>
            <Text style={styles.rssi}>RSSI: {verification.rssi} dBm</Text>
          </Surface>

          <EPCDisplay epcHex={verification.epc} />

          {verification.decodedUser && (
            <Surface style={styles.memCard}>
              <Text style={styles.sectionLabel}>User Memory décodée</Text>
              <InfoRow label="Date d'expiration" value={verification.decodedUser.expiryDate} />
              <InfoRow label="Numéro de lot" value={verification.decodedUser.lotNumber} />
              <InfoRow label="ID Trackt00" value={verification.decodedUser.trackt00Id} />
            </Surface>
          )}

          {verification.dbRecord && (
            <Surface style={styles.dbCard}>
              <Text style={styles.sectionLabel}>Enregistrement local</Text>
              <InfoRow label="Produit" value={verification.dbRecord.productName} />
              <InfoRow label="SKU" value={verification.dbRecord.sku} />
              <InfoRow label="Encodé le" value={new Date(verification.dbRecord.encodedAt).toLocaleString('fr-FR')} />
            </Surface>
          )}

          <Button mode="outlined" onPress={() => setStatus('idle')} style={styles.retryBtn}>
            Vérifier un autre tag
          </Button>
        </View>
      )}

      {status === 'error' && (
        <Surface style={styles.errorCard}>
          <Text style={styles.errorIcon}>⚠️</Text>
          <Text style={styles.errorText}>{lastError}</Text>
          <Button mode="contained" onPress={() => setStatus('idle')} style={styles.btn}>
            Réessayer
          </Button>
        </Surface>
      )}
    </View>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background, padding: 16, gap: 16 },
  promptCard: {
    flex: 1,
    padding: 32,
    borderRadius: 16,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  promptIcon: { fontSize: 56 },
  promptTitle: { fontSize: 22, fontWeight: '700', color: COLORS.onSurface },
  promptText: { fontSize: 15, color: COLORS.onSurfaceVariant, textAlign: 'center', lineHeight: 22 },
  btn: { marginTop: 8, backgroundColor: COLORS.primary, borderRadius: 10 },
  btnLabel: { fontSize: 15, fontWeight: '700', color: '#000', paddingVertical: 4 },
  results: { gap: 12 },
  resultBanner: {
    padding: 16,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 2,
    alignItems: 'center',
  },
  resultText: { fontSize: 18, fontWeight: '700' },
  rssi: { fontSize: 12, color: COLORS.onSurfaceVariant, marginTop: 4 },
  memCard: { padding: 16, borderRadius: 12, backgroundColor: COLORS.surface, gap: 6 },
  dbCard: { padding: 16, borderRadius: 12, backgroundColor: COLORS.surfaceVariant, gap: 6 },
  sectionLabel: { fontSize: 11, color: COLORS.onSurfaceVariant, textTransform: 'uppercase', letterSpacing: 1.5, marginBottom: 4 },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between' },
  infoLabel: { fontSize: 13, color: COLORS.onSurfaceVariant },
  infoValue: { fontSize: 13, color: COLORS.onSurface, fontWeight: '500' },
  retryBtn: { marginTop: 4 },
  errorCard: {
    padding: 32, borderRadius: 16, backgroundColor: COLORS.surface,
    alignItems: 'center', gap: 16,
  },
  errorIcon: { fontSize: 48 },
  errorText: { fontSize: 15, color: COLORS.error, textAlign: 'center' },
});
