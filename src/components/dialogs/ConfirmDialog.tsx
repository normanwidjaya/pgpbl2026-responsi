import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { AppText } from '../ui/AppText';
import { Button } from '../ui/Button';
import { DialogFooter, DialogHeader, DialogShell } from './Dialog';
import { FEATURE_ICONS } from '../ui/featureIcons';
import {
  FEATURE_COLORS,
  FEATURE_TYPE_META,
  type MapFeature,
} from '../../domain/feature';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { colors, radii } from '../../theme/tokens';

interface ConfirmDialogProps {
  feature: MapFeature;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

export function ConfirmDialog({
  feature,
  onClose,
  onConfirm,
}: ConfirmDialogProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const meta = FEATURE_TYPE_META[feature.type];
  const palette = FEATURE_COLORS[feature.color];

  useEscapeKey(!busy, onClose);

  const handleConfirm = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
      onClose();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Gagal menghapus objek. Coba lagi.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <DialogShell
      variant="center"
      maxWidth={430}
      onClose={onClose}
      closeDisabled={busy}
      testID="confirm-dialog"
    >
      <DialogHeader
        eyebrow="Konfirmasi"
        title="Hapus objek ini?"
        icon={
          <MaterialCommunityIcons
            name="trash-can-outline"
            size={20}
            color={colors.danger}
          />
        }
        iconBackground={colors.dangerSoft}
        onClose={onClose}
        closeDisabled={busy}
      />
      <View style={styles.body}>
        <View style={styles.preview}>
          <View style={[styles.previewIcon, { backgroundColor: palette.soft }]}>
            <MaterialCommunityIcons
              name={FEATURE_ICONS[feature.type]}
              size={20}
              color={palette.hex}
            />
          </View>
          <View style={styles.previewCopy}>
            <AppText variant="subheading" numberOfLines={1}>
              {feature.name}
            </AppText>
            <AppText variant="caption" color={colors.muted}>
              {meta.title}
            </AppText>
          </View>
        </View>
        <AppText variant="body" color={colors.inkSoft} style={styles.message}>
          Objek ini akan dihapus dari peta dan penyimpanan. Tindakan ini tidak
          bisa dibatalkan.
        </AppText>
        {error ? (
          <View style={styles.errorBox} testID="confirm-error">
            <AppText variant="caption" color={colors.danger} style={styles.errorText}>
              {error}
            </AppText>
          </View>
        ) : null}
      </View>
      <DialogFooter>
        <Button
          label="Batal"
          variant="secondary"
          onPress={onClose}
          disabled={busy}
          style={styles.footerButton}
          testID="confirm-cancel"
        />
        <Button
          label="Ya, hapus"
          icon="trash-outline"
          variant="danger"
          onPress={() => {
            void handleConfirm();
          }}
          loading={busy}
          style={styles.footerButton}
          testID="confirm-delete"
        />
      </DialogFooter>
    </DialogShell>
  );
}

const styles = StyleSheet.create({
  body: {
    paddingHorizontal: 20,
    paddingBottom: 4,
    gap: 11,
  },
  preview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
  },
  previewIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewCopy: {
    flex: 1,
    minWidth: 0,
  },
  message: {
    lineHeight: 21,
  },
  errorBox: {
    backgroundColor: colors.dangerSoft,
    borderRadius: 11,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
  },
  errorText: {
    lineHeight: 17,
  },
  footerButton: {
    flex: 1,
  },
});
