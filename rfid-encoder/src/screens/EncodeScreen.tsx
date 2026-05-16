import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, StyleSheet, ScrollView, Vibration, KeyboardAvoidingView, Platform,
  NativeEventEmitter, NativeModules,
} from 'react-native';
import {
  Text, TextInput, Button, Surface, Snackbar, ActivityIndicator, Switch,
} from 'react-native-paper';
import { useEncoderStore } from '../store/useEncoderStore';
import { DatabaseService } from '../services/DatabaseService';
import { RFIDService } from '../services/RFIDService';
import { encodeEPC, encodeUserMemory } from '../services/EPCService';
import { EPCDisplay } from '../components/EPCDisplay';
import { TagStatusBadge } from '../components/TagStatusBadge';
import { COLORS } from '../theme/theme';

const TRIGGER_KEYCODE = 280;

export function EncodeScreen() {
  const {
    formData, updateFormData,
    encodeStatus, setEncodeStatus,
    currentEPC, setCurrentEPC,
    currentUserMemory, setCurrentUserMemory,
    nextSerial, incrementSerial,
    setLastEncodedRecord,
    lastError, setError,
  } = useEncoderStore();

  const [autoIncrement, setAutoIncrement] = useState(true);
  const [snackVisible, setSnackVisible] = useState(false);
  const [snackMsg, setSnackMsg] = useState('');
  const isEncoding = useRef(false);

  const recomputeEPC = useCallback(() => {
    if (!formData.companyPrefix || !formData.sku) return;
    try {
      const epc = encodeEPC({
        companyPrefix: formData.companyPrefix,
        itemRef: formData.sku.replace(/\D/g, '').substring(0, 6).padStart(6, '0'),
        serial: nextSerial,
      });
      const mem = encodeUserMemory({
        expiryDate: formData.expiryDate,
        lotNumber: formData.lotNumber,
        trackt00Id: formData.trackt00Id,
      });
      setCurrentEPC(epc);
      setCurrentUserMemory(mem);
      setEncodeStatus('ready');
    } catch (e) {
      setEncodeStatus('idle');
    }
  }, [formData, nextSerial, setCurrentEPC, setCurrentUserMemory, setEncodeStatus]);

  useEffect(() => {
    recomputeEPC();
  }, [recomputeEPC]);

  const performEncode = useCallback(async () => {
    if (isEncoding.current || !currentEPC || !currentUserMemory) return;
    if (encodeStatus !== 'ready') return;

    isEncoding.current = true;
    setEncodeStatus('encoding');
    setError(null);

    try {
      const result = await RFIDService.writeTag(currentEPC, currentUserMemory);

      if (result.success) {
        Vibration.vibrate(80);
        const now = new Date().toISOString();
        const id = await DatabaseService.insertEncoding({
          epc: currentEPC,
          userMemoryHex: currentUserMemory,
          productName: formData.productName,
          sku: formData.sku,
          expiryDate: formData.expiryDate.toISOString().split('T')[0],
          lotNumber: formData.lotNumber,
          trackt00Id: formData.trackt00Id,
          serial: nextSerial,
          encodedAt: now,
          verified: false,
        });

        setLastEncodedRecord({
          id,
          epc: currentEPC,
          userMemoryHex: currentUserMemory,
          productName: formData.productName,
          sku: formData.sku,
          expiryDate: formData.expiryDate.toISOString().split('T')[0],
          lotNumber: formData.lotNumber,
          trackt00Id: formData.trackt00Id,
          serial: nextSerial,
          encodedAt: now,
          verified: false,
        });

        setEncodeStatus('success');
        showSnack(`Tag encodé : série #${nextSerial}`);

        if (autoIncrement) {
          incrementSerial();
          setTimeout(() => setEncodeStatus('ready'), 1500);
        }
      } else {
        throw new Error(result.error ?? 'Échec écriture');
      }
    } catch (e: any) {
      Vibration.vibrate([0, 100, 100, 100]);
      setError(e.message ?? 'Erreur inconnue');
      setEncodeStatus('error');
      showSnack(`Erreur : ${e.message}`);
      setTimeout(() => setEncodeStatus('ready'), 2000);
    } finally {
      isEncoding.current = false;
    }
  }, [
    currentEPC, currentUserMemory, encodeStatus, formData,
    nextSerial, autoIncrement, incrementSerial,
    setEncodeStatus, setError, setLastEncodedRecord,
  ]);

  useEffect(() => {
    if (!RFIDService.isInMockMode()) {
      const emitter = new NativeEventEmitter(NativeModules.ZebraRfid);
      const sub = emitter.addListener('ZebraRfidTrigger', (event: { type: string }) => {
        if (event.type === 'TRIGGER_DOWN') performEncode();
      });
      return () => sub.remove();
    }
  }, [performEncode]);

  function showSnack(msg: string) {
    setSnackMsg(msg);
    setSnackVisible(true);
  }

  const expiryStr = formData.expiryDate.toISOString().split('T')[0];

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">

        <View style={styles.statusRow}>
          <TagStatusBadge status={encodeStatus} />
          <Text style={styles.serialLabel}>Série #{nextSerial}</Text>
        </View>

        <Surface style={styles.form}>
          <Text style={styles.sectionTitle}>Informations produit</Text>

          <TextInput
            label="Nom du produit"
            value={formData.productName}
            onChangeText={v => updateFormData({ productName: v })}
            style={styles.input}
            mode="outlined"
            outlineColor={COLORS.border}
            activeOutlineColor={COLORS.primary}
          />
          <TextInput
            label="SKU / Code article"
            value={formData.sku}
            onChangeText={v => updateFormData({ sku: v })}
            style={styles.input}
            mode="outlined"
            keyboardType="numeric"
            outlineColor={COLORS.border}
            activeOutlineColor={COLORS.primary}
          />
          <TextInput
            label="Numéro de lot"
            value={formData.lotNumber}
            onChangeText={v => updateFormData({ lotNumber: v })}
            style={styles.input}
            mode="outlined"
            outlineColor={COLORS.border}
            activeOutlineColor={COLORS.primary}
          />
          <TextInput
            label="ID Trackt00"
            value={formData.trackt00Id}
            onChangeText={v => updateFormData({ trackt00Id: v })}
            style={styles.input}
            mode="outlined"
            outlineColor={COLORS.border}
            activeOutlineColor={COLORS.primary}
          />
          <TextInput
            label="Date d'expiration (AAAA-MM-JJ)"
            value={expiryStr}
            onChangeText={v => {
              const d = new Date(v);
              if (!isNaN(d.getTime())) updateFormData({ expiryDate: d });
            }}
            style={styles.input}
            mode="outlined"
            keyboardType="numeric"
            outlineColor={COLORS.border}
            activeOutlineColor={COLORS.primary}
          />
          <TextInput
            label="Préfixe GS1 (Company Prefix)"
            value={formData.companyPrefix}
            onChangeText={v => updateFormData({ companyPrefix: v })}
            style={styles.input}
            mode="outlined"
            keyboardType="numeric"
            outlineColor={COLORS.border}
            activeOutlineColor={COLORS.primary}
          />
        </Surface>

        <EPCDisplay epcHex={currentEPC} />

        {currentUserMemory && (
          <Surface style={styles.memCard}>
            <Text style={styles.sectionTitle}>User Memory Bank</Text>
            <Text style={styles.memHex}>{currentUserMemory.match(/.{1,8}/g)?.join(' ')}</Text>
            <Text style={styles.memInfo}>
              Expiry: {expiryStr} · Lot: {formData.lotNumber} · ID: {formData.trackt00Id}
            </Text>
          </Surface>
        )}

        <View style={styles.autoRow}>
          <Text style={styles.autoLabel}>Auto-incrémenter la série</Text>
          <Switch value={autoIncrement} onValueChange={setAutoIncrement} color={COLORS.primary} />
        </View>

        <Button
          mode="contained"
          onPress={performEncode}
          disabled={encodeStatus === 'encoding' || encodeStatus === 'idle'}
          style={[
            styles.encodeBtn,
            encodeStatus === 'success' && styles.encodeBtnSuccess,
            encodeStatus === 'error' && styles.encodeBtnError,
          ]}
          contentStyle={styles.encodeBtnContent}
          labelStyle={styles.encodeBtnLabel}
        >
          {encodeStatus === 'encoding'
            ? 'Encodage en cours…'
            : encodeStatus === 'success'
            ? 'Encodé avec succès ✓'
            : encodeStatus === 'error'
            ? 'Erreur — Réessayer'
            : 'ENCODER LE TAG'}
        </Button>

        <Text style={styles.triggerHint}>
          {RFIDService.isInMockMode()
            ? 'Mode simulation — appuyez sur le bouton ci-dessus'
            : 'Visez le tag RFID · Appuyez sur le trigger ou le bouton'}
        </Text>
      </ScrollView>

      <Snackbar
        visible={snackVisible}
        onDismiss={() => setSnackVisible(false)}
        duration={2500}
        style={{ backgroundColor: encodeStatus === 'error' ? COLORS.error : COLORS.surface }}
      >
        {snackMsg}
      </Snackbar>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: 16, paddingBottom: 40, gap: 16 },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  serialLabel: {
    fontFamily: 'monospace',
    fontSize: 14,
    color: COLORS.onSurfaceVariant,
  },
  form: {
    padding: 16,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    gap: 4,
  },
  sectionTitle: {
    fontSize: 11,
    color: COLORS.onSurfaceVariant,
    textTransform: 'uppercase',
    letterSpacing: 1.5,
    marginBottom: 8,
  },
  input: {
    backgroundColor: COLORS.surfaceVariant,
    marginBottom: 4,
  },
  memCard: {
    padding: 16,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceVariant,
    gap: 8,
  },
  memHex: {
    fontFamily: 'monospace',
    fontSize: 12,
    color: COLORS.monospace,
    lineHeight: 20,
  },
  memInfo: {
    fontSize: 12,
    color: COLORS.onSurfaceVariant,
  },
  autoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  autoLabel: {
    fontSize: 15,
    color: COLORS.onSurface,
  },
  encodeBtn: {
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    marginTop: 8,
  },
  encodeBtnSuccess: { backgroundColor: '#1B5E20' },
  encodeBtnError: { backgroundColor: COLORS.error },
  encodeBtnContent: { paddingVertical: 10 },
  encodeBtnLabel: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: 1,
    color: '#000',
  },
  triggerHint: {
    textAlign: 'center',
    color: COLORS.onSurfaceVariant,
    fontSize: 13,
    fontStyle: 'italic',
  },
});
