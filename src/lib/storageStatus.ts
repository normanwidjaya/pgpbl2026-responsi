import type { StorageMode } from '../data/contracts';
import { colors } from '../theme/tokens';

export type StorageTone = 'warning' | 'success' | 'danger';

export interface StoragePresentation {
  tone: StorageTone;
  /** Short label for the floating mobile badge. */
  compactLabel: string;
  /** Title for cards and the connection status dialog. */
  title: string;
  /** One or two sentences explaining what is happening. */
  description: string;
  toneColor: string;
  toneSoft: string;
}

export interface StoragePresentationInput {
  mode: StorageMode;
  connected: boolean;
  hasError?: boolean;
  projectId?: string | null;
}

/**
 * Translates raw storage state into honest, user-facing copy. The app never
 * claims data is in Firebase while running on local drafts.
 */
export function getStoragePresentation({
  mode,
  connected,
  hasError = false,
  projectId,
}: StoragePresentationInput): StoragePresentation {
  if (mode === 'local') {
    return {
      tone: 'warning',
      compactLabel: 'Belum terhubung',
      title: 'Belum terhubung ke Firebase',
      description:
        'Mode draf lokal aktif. Objek disimpan di browser ini.',
      toneColor: colors.warning,
      toneSoft: colors.warningSoft,
    };
  }

  if (hasError) {
    return {
      tone: 'danger',
      compactLabel: 'Tidak terhubung',
      title: 'Tidak terhubung ke Firebase',
      description:
        'Realtime Database tidak dapat diakses. Periksa konfigurasi Firebase.',
      toneColor: colors.danger,
      toneSoft: colors.dangerSoft,
    };
  }

  if (!connected) {
    return {
      tone: 'warning',
      compactLabel: 'Menghubungkan…',
      title: 'Menghubungkan ke Firebase…',
      description: 'Menunggu koneksi ke Realtime Database.',
      toneColor: colors.warning,
      toneSoft: colors.warningSoft,
    };
  }

  return {
    tone: 'success',
    compactLabel: 'Tersambung',
    title: 'Firebase tersambung',
    description: projectId
      ? `Sinkron real-time ke proyek ${projectId}.`
      : 'Sinkron real-time ke Firebase Realtime Database.',
    toneColor: colors.success,
    toneSoft: colors.successSoft,
  };
}
