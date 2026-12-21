import React from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AppText } from './ui/AppText';
import { Button } from './ui/Button';
import { FEATURE_ACTION_ICONS } from './ui/featureIcons';
import {
  FEATURE_COLORS,
  FEATURE_TYPE_META,
  type FeatureType,
} from '../domain/feature';
import type { MapMode } from './map/types';
import { colors, fonts, radii, shadows } from '../theme/tokens';

interface DrawDockProps {
  mode: Exclude<MapMode, 'browse'>;
  vertexCount: number;
  canUndo: boolean;
  canFinish: boolean;
  busy?: boolean;
  variant: 'floating' | 'docked';
  bottomInset?: number;
  onUndo: () => void;
  onCancel: () => void;
  onFinish: () => void;
  style?: StyleProp<ViewStyle>;
}

const TITLES: Record<FeatureType, string> = {
  point: 'Menggambar titik',
  polyline: 'Menggambar garis',
  polygon: 'Menggambar area',
};

const FINISH_LABELS: Record<FeatureType, string> = {
  point: 'Simpan titik',
  polyline: 'Simpan garis',
  polygon: 'Simpan area',
};

function getProgressText(
  mode: FeatureType,
  vertexCount: number,
): { text: string; ready: boolean } {
  if (mode === 'point') {
    if (vertexCount === 0) return { text: 'Ketuk peta', ready: false };
    return {
      text: `${vertexCount} titik ditambahkan`,
      ready: true,
    };
  }
  const min = FEATURE_TYPE_META[mode].minCoordinates;
  if (vertexCount < min) {
    return { text: `${vertexCount} dari ${min} titik`, ready: false };
  }
  return { text: `${vertexCount} titik · siap`, ready: true };
}

/**
 * Drawing toolbar. A light paper card with a thin accent stripe in the
 * object's colour, docked on phones/tablets and floating on desktop. The
 * "Simpan" button opens the name + keterangan form before anything is saved.
 */
export function DrawDock({
  mode,
  vertexCount,
  canUndo,
  canFinish,
  busy = false,
  variant,
  bottomInset = 0,
  onUndo,
  onCancel,
  onFinish,
  style,
}: DrawDockProps) {
  const meta = FEATURE_TYPE_META[mode];
  const palette = FEATURE_COLORS[meta.defaultColor];
  const progress = getProgressText(mode, vertexCount);
  const isFloating = variant === 'floating';
  const finishLabel = FINISH_LABELS[mode];

  const actions = (
    <View style={[styles.actions, isFloating && styles.actionsFloating]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Hapus titik terakhir"
        accessibilityState={{ disabled: !canUndo || busy }}
        disabled={!canUndo || busy}
        onPress={onUndo}
        testID="draw-undo"
        style={({ pressed }) => [
          styles.undoButton,
          (!canUndo || busy) && styles.undoDisabled,
          pressed && { opacity: 0.7 },
        ]}
      >
        <Ionicons name="arrow-undo-outline" size={17} color={colors.inkSoft} />
      </Pressable>
      <Button
        label="Batal"
        variant="secondary"
        onPress={onCancel}
        disabled={busy}
        style={isFloating ? styles.floatingActionButton : styles.actionButton}
        testID="draw-cancel"
      />
      <Button
        label={finishLabel}
        icon="checkmark"
        variant="primary"
        onPress={onFinish}
        disabled={!canFinish || busy}
        loading={busy}
        style={
          isFloating
            ? styles.floatingFinishButton
            : [styles.actionButton, styles.finishButton]
        }
        testID="draw-finish"
      />
    </View>
  );

  return (
    <View
      pointerEvents="box-none"
      style={[isFloating ? styles.floatingRoot : styles.dockedRoot, style]}
    >
      <View
        style={[
          isFloating ? styles.floatingCard : styles.dockedCard,
          !isFloating && {
            paddingBottom: Math.max(bottomInset, 10) + 10,
          },
        ]}
      >
        <View style={[styles.accent, { backgroundColor: palette.hex }]} />
        <View
          style={[
            styles.inner,
            isFloating ? styles.innerFloating : styles.innerDocked,
          ]}
        >
          <View style={styles.infoRow}>
            <View style={[styles.iconTile, { backgroundColor: palette.soft }]}>
              <MaterialCommunityIcons
                name={FEATURE_ACTION_ICONS[mode]}
                size={20}
                color={palette.hex}
              />
            </View>
            <View style={styles.copy}>
              <AppText
                color={colors.ink}
                numberOfLines={1}
                style={styles.title}
              >
                {TITLES[mode]}
              </AppText>
              <AppText
                variant="caption"
                color={colors.muted}
                numberOfLines={2}
                style={styles.hint}
              >
                {meta.drawHint}
              </AppText>
            </View>
            <View style={styles.progress} testID="draw-progress">
              {progress.ready ? (
                <Ionicons
                  name="checkmark-circle"
                  size={14}
                  color={colors.forest}
                />
              ) : null}
              <AppText
                variant="caption"
                color={progress.ready ? colors.forest : colors.muted}
                numberOfLines={1}
              >
                {progress.text}
              </AppText>
            </View>
          </View>
          {actions}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  floatingRoot: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 20,
    zIndex: 35,
    alignItems: 'center',
  },
  dockedRoot: {
    width: '100%',
    zIndex: 35,
  },
  floatingCard: {
    width: '100%',
    maxWidth: 720,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    overflow: 'hidden',
    ...shadows.floating,
  },
  dockedCard: {
    width: '100%',
    backgroundColor: colors.surface,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderTopWidth: 1,
    borderColor: colors.borderStrong,
    paddingTop: 14,
    paddingHorizontal: 16,
    overflow: 'hidden',
    ...shadows.sheet,
  },
  accent: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 3,
  },
  inner: {
    width: '100%',
  },
  innerFloating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 11,
  },
  innerDocked: {
    alignSelf: 'center',
    maxWidth: 760,
    gap: 12,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  iconTile: {
    width: 36,
    height: 36,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  copy: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontFamily: fonts.semibold,
    fontSize: 14.5,
    lineHeight: 19,
    letterSpacing: -0.1,
  },
  hint: {
    marginTop: 1,
    lineHeight: 15.5,
  },
  progress: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 0,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  actionsFloating: {
    flexShrink: 0,
  },
  undoButton: {
    width: 42,
    height: 44,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    cursor: 'pointer',
    userSelect: 'none',
  },
  undoDisabled: {
    opacity: 0.35,
  },
  actionButton: {
    flex: 1,
    minWidth: 0,
  },
  finishButton: {
    flex: 1.3,
  },
  floatingActionButton: {
    flexGrow: 0,
    flexShrink: 0,
    minWidth: 76,
    paddingHorizontal: 12,
  },
  floatingFinishButton: {
    flexGrow: 0,
    flexShrink: 0,
    minWidth: 136,
    paddingHorizontal: 12,
  },
});
