import React from 'react';
import { StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AppText } from './ui/AppText';
import { EmptyMapIllustration } from './EmptyMapIllustration';
import type { StorageMode } from '../data/contracts';
import { colors } from '../theme/tokens';

interface EmptyStateProps {
  variant?: 'sidebar' | 'sheet';
  storageMode: StorageMode;
}

export function EmptyState({
  variant = 'sidebar',
  storageMode,
}: EmptyStateProps) {
  const isSheet = variant === 'sheet';
  const note =
    storageMode === 'local'
      ? 'Tersimpan otomatis di browser ini.'
      : 'Langsung tersimpan ke Firebase.';
  const body = isSheet
    ? 'Mulai dari satu titik, garis, atau area. Tiap objek bisa diberi nama dan keterangan.'
    : 'Mulai dari satu titik, garis, atau area. Setelah digambar, beri nama dan keterangan supaya mudah dicari lagi.';

  return (
    <View
      style={[styles.root, isSheet ? styles.rootSheet : styles.rootSidebar]}
      testID="empty-state"
    >
      <EmptyMapIllustration
        width={isSheet ? 212 : 236}
        height={isSheet ? 100 : 116}
      />
      <AppText
        variant="subheading"
        color={colors.ink}
        style={styles.title}
      >
        Peta ini masih kosong
      </AppText>
      <AppText
        variant="caption"
        color={colors.muted}
        style={styles.body}
      >
        {body}
      </AppText>
      <View style={styles.noteRow}>
        <Ionicons
          name={
            storageMode === 'local'
              ? 'phone-portrait-outline'
              : 'cloud-done-outline'
          }
          size={13}
          color={colors.muted}
        />
        <AppText variant="tiny" color={colors.muted}>
          {note}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  rootSidebar: {
    paddingHorizontal: 8,
    paddingTop: 10,
    paddingBottom: 12,
  },
  rootSheet: {
    paddingHorizontal: 10,
    paddingTop: 0,
    paddingBottom: 2,
  },
  title: {
    marginTop: 10,
    textAlign: 'center',
  },
  body: {
    marginTop: 4,
    textAlign: 'center',
    maxWidth: 300,
    lineHeight: 17.5,
  },
  noteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 8,
  },
});
