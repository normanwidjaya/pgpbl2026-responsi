import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AppText } from '../ui/AppText';
import { Button } from '../ui/Button';
import { DialogFooter, DialogHeader, DialogShell } from './Dialog';
import { getStoragePresentation } from '../../lib/storageStatus';
import type { StorageMode } from '../../data/contracts';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { colors, radii } from '../../theme/tokens';

interface StorageStatusDialogProps {
  storageMode: StorageMode;
  connected: boolean;
  hasError: boolean;
  projectId?: string | null;
  errorMessage?: string | null;
  onClose: () => void;
}

/**
 * Compact connection status. It only answers one question for the user:
 * is this workspace connected to Firebase right now, or not?
 */
export function StorageStatusDialog({
  storageMode,
  connected,
  hasError,
  projectId,
  errorMessage,
  onClose,
}: StorageStatusDialogProps) {
  const presentation = getStoragePresentation({
    mode: storageMode,
    connected,
    hasError,
    projectId,
  });

  useEscapeKey(true, onClose);

  const statusIcon =
    storageMode === 'local'
      ? 'cloud-offline-outline'
      : hasError
        ? 'warning-outline'
        : connected
          ? 'cloud-done-outline'
          : 'sync-outline';

  return (
    <DialogShell
      variant="center"
      maxWidth={430}
      onClose={onClose}
      testID="guide-dialog"
    >
      <DialogHeader
        eyebrow="Status penyimpanan"
        title="Status Firebase"
        icon={
          <Ionicons
            name="cloud-outline"
            size={20}
            color={colors.forest}
          />
        }
        onClose={onClose}
      />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.statusCard,
            { backgroundColor: presentation.toneSoft },
          ]}
          testID="storage-status"
        >
          <View
            style={[
              styles.statusIcon,
              { backgroundColor: colors.glassSurface },
            ]}
          >
            <Ionicons
              name={statusIcon}
              size={22}
              color={presentation.toneColor}
            />
          </View>
          <View style={styles.statusCopy}>
            <AppText variant="eyebrow" color={presentation.toneColor}>
              Status koneksi
            </AppText>
            <AppText
              variant="subheading"
              color={colors.ink}
              style={styles.statusTitle}
              testID="storage-status-title"
            >
              {presentation.title}
            </AppText>
            <AppText
              variant="caption"
              color={colors.inkSoft}
              style={styles.statusBody}
            >
              {presentation.description}
            </AppText>
          </View>
        </View>
        {errorMessage ? (
          <View style={styles.errorBox} testID="storage-status-error">
            <AppText
              variant="caption"
              color={colors.danger}
              style={styles.errorText}
            >
              {errorMessage}
            </AppText>
          </View>
        ) : null}
      </ScrollView>
      <DialogFooter>
        <Button
          label="Tutup"
          onPress={onClose}
          variant="primary"
          style={styles.closeButton}
          testID="guide-close"
        />
      </DialogFooter>
    </DialogShell>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexShrink: 1,
  },
  body: {
    paddingHorizontal: 20,
    paddingBottom: 4,
    gap: 10,
  },
  statusCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
    padding: 13,
    borderRadius: radii.lg,
  },
  statusIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  statusCopy: {
    flex: 1,
    minWidth: 0,
  },
  statusTitle: {
    marginTop: 1,
  },
  statusBody: {
    marginTop: 2,
    lineHeight: 17,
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
  closeButton: {
    flex: 1,
  },
});
