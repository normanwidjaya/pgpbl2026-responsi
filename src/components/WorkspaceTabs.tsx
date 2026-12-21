import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AppText } from './ui/AppText';
import { colors, fonts, radii, shadows } from '../theme/tokens';

export type WorkspaceView = 'mine' | 'case';

interface WorkspaceTabsProps {
  value: WorkspaceView;
  onChange: (value: WorkspaceView) => void;
  disabled?: boolean;
  /** Number shown beside "Objek saya"; omit to hide the count pill. */
  mineCount?: number;
  style?: StyleProp<ViewStyle>;
}

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

interface TabDefinition {
  value: WorkspaceView;
  label: string;
  icon: IoniconName;
}

const TABS: readonly TabDefinition[] = [
  { value: 'mine', label: 'Objek saya', icon: 'map-outline' },
  { value: 'case', label: 'Contoh kasus', icon: 'layers-outline' },
];

interface TabButtonProps {
  tab: TabDefinition;
  active: boolean;
  disabled: boolean;
  mineCount?: number;
  onPress: () => void;
}

function TabButton({
  tab,
  active,
  disabled,
  mineCount,
  onPress,
}: TabButtonProps) {
  const [hovered, setHovered] = useState(false);
  const showCount =
    tab.value === 'mine' && typeof mineCount === 'number' && mineCount >= 0;

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={
        showCount ? `${tab.label}, ${mineCount} objek` : tab.label
      }
      accessibilityState={{ selected: active, disabled }}
      aria-selected={active}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      testID={`workspace-tab-${tab.value}`}
      style={({ pressed }) => [
        styles.tab,
        active && styles.tabActive,
        hovered && !disabled && !active && styles.tabHover,
        pressed && styles.tabPressed,
        disabled && styles.tabDisabled,
      ]}
    >
      <Ionicons
        name={tab.icon}
        size={15}
        color={active ? colors.forest : colors.muted}
      />
      <AppText
        variant="caption"
        color={active ? colors.ink : colors.inkSoft}
        numberOfLines={1}
        style={[styles.label, active && styles.labelActive]}
      >
        {tab.label}
      </AppText>
      {showCount ? (
        <View style={[styles.countPill, active && styles.countPillActive]}>
          <AppText
            variant="tiny"
            color={active ? colors.forest : colors.muted}
            style={styles.countText}
          >
            {mineCount}
          </AppText>
        </View>
      ) : null}
    </Pressable>
  );
}

/**
 * Segmented switch between the user's editable workspace and the bundled
 * Sukoharjo flood case study. Disabled while a drawing/action is in progress.
 */
export function WorkspaceTabs({
  value,
  onChange,
  disabled = false,
  mineCount,
  style,
}: WorkspaceTabsProps) {
  return (
    <View
      accessibilityRole="tablist"
      testID="workspace-tabs"
      style={[styles.root, style]}
    >
      {TABS.map((tab) => (
        <TabButton
          key={tab.value}
          tab={tab}
          active={value === tab.value}
          disabled={disabled}
          mineCount={mineCount}
          onPress={() => {
            if (value !== tab.value) onChange(tab.value);
          }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 3,
    padding: 3,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceStrong,
  },
  tab: {
    flex: 1,
    minWidth: 0,
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 8,
    borderRadius: radii.sm,
    cursor: 'pointer',
    userSelect: 'none',
  },
  tabActive: {
    backgroundColor: colors.surface,
    ...shadows.subtle,
  },
  tabHover: {
    backgroundColor: colors.tabHover,
  },
  tabPressed: {
    opacity: 0.78,
  },
  tabDisabled: {
    opacity: 0.62,
  },
  label: {
    fontFamily: fonts.semibold,
    fontSize: 12,
    flexShrink: 1,
  },
  labelActive: {
    fontFamily: fonts.bold,
  },
  countPill: {
    minWidth: 17,
    height: 17,
    paddingHorizontal: 4,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.countBackground,
  },
  countPillActive: {
    backgroundColor: colors.forestSoft,
  },
  countText: {
    fontSize: 9.5,
    lineHeight: 12,
    fontFamily: fonts.monoMedium,
  },
});
