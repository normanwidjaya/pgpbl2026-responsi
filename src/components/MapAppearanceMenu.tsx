import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { AppText } from './ui/AppText';
import { Button } from './ui/Button';
import { DialogFooter, DialogHeader, DialogShell } from './dialogs/Dialog';
import { basemapList, type BasemapId } from '../config/map';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { useTheme } from '../theme/ThemeProvider';
import {
  colors,
  fonts,
  radii,
  shadows,
} from '../theme/tokens';

interface MapAppearanceMenuProps {
  basemap: BasemapId;
  onChangeBasemap: (id: BasemapId) => void;
}

type BasemapIconName = React.ComponentProps<
  typeof MaterialCommunityIcons
>['name'];

const BASEMAP_ICONS: Record<BasemapId, BasemapIconName> = {
  streets: 'map-outline',
  satellite: 'satellite-variant',
};

/**
 * Floating "Tampilan" control (bottom-right of the map).
 *
 * It opens a compact dialog that switches the tile basemap (OpenStreetMap
 * streets ↔ Esri satellite imagery) and the interface theme (light ↔ dark).
 * Both choices persist in localStorage; the theme itself is applied by
 * ThemeProvider through `html[data-theme]`.
 *
 * The dialog (rather than an anchored popover) keeps every option reachable
 * with one hand on phones and avoids fighting the floating top bar/controls
 * for space on small viewports.
 */
export function MapAppearanceMenu({
  basemap,
  onChangeBasemap,
}: MapAppearanceMenuProps) {
  const { mode, setMode } = useTheme();
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState(false);
  const isDark = mode === 'dark';
  const close = () => setOpen(false);

  useEscapeKey(open, close);

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Atur tampilan peta: jenis peta dan tema"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(true)}
        onHoverIn={() => setHovered(true)}
        onHoverOut={() => setHovered(false)}
        testID="map-appearance-toggle"
        style={({ pressed }) => [
          styles.trigger,
          hovered && styles.triggerHovered,
          pressed && styles.pressed,
        ]}
      >
        <Ionicons name="layers-outline" size={18} color={colors.inkSoft} />
        <AppText variant="caption" color={colors.ink} style={styles.triggerLabel}>
          Tampilan
        </AppText>
      </Pressable>

      {open ? (
        <DialogShell
          variant="center"
          maxWidth={420}
          onClose={close}
          testID="map-appearance-dialog"
        >
          <DialogHeader
            eyebrow="Pengaturan tampilan"
            title="Tampilan peta"
            icon={<Ionicons name="layers-outline" size={19} color={colors.forest} />}
            onClose={close}
          />
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.body}
            showsVerticalScrollIndicator={false}
          >
            <AppText variant="caption" color={colors.muted} style={styles.intro}>
              Pilih jenis peta dan tema antarmuka. Perubahan langsung terlihat di
              peta dan tersimpan di perangkat ini.
            </AppText>

            <View
              accessibilityRole="radiogroup"
              accessibilityLabel="Jenis peta"
              style={styles.group}
            >
              <AppText variant="eyebrow" color={colors.muted} style={styles.groupLabel}>
                JENIS PETA
              </AppText>
              <View style={styles.optionList}>
                {basemapList.map((option) => {
                  const selected = option.id === basemap;
                  return (
                    <Pressable
                      key={option.id}
                      accessibilityRole="radio"
                      accessibilityLabel={`${option.label}, ${option.hint}`}
                      accessibilityState={{ selected, checked: selected }}
                      aria-checked={selected}
                      onPress={() => onChangeBasemap(option.id)}
                      testID={`basemap-option-${option.id}`}
                      style={({ pressed }) => [
                        styles.option,
                        selected && styles.optionSelected,
                        pressed && styles.pressed,
                      ]}
                    >
                      <View style={styles.optionIcon}>
                        <MaterialCommunityIcons
                          name={BASEMAP_ICONS[option.id]}
                          size={19}
                          color={selected ? colors.forest : colors.inkSoft}
                        />
                      </View>
                      <View style={styles.optionCopy}>
                        <AppText
                          variant="subheading"
                          color={colors.ink}
                          style={styles.optionTitle}
                          numberOfLines={1}
                        >
                          {option.label}
                        </AppText>
                        <AppText variant="tiny" color={colors.muted} numberOfLines={1}>
                          {option.hint}
                        </AppText>
                      </View>
                      <Ionicons
                        name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                        size={20}
                        color={selected ? colors.forest : colors.faint}
                      />
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View
              accessibilityRole="radiogroup"
              accessibilityLabel="Tema antarmuka"
              style={styles.group}
            >
              <AppText variant="eyebrow" color={colors.muted} style={styles.groupLabel}>
                TEMA ANTARMUKA
              </AppText>
              <View style={styles.themeRow}>
                <Pressable
                  accessibilityRole="radio"
                  accessibilityLabel="Mode terang"
                  accessibilityState={{ selected: !isDark, checked: !isDark }}
                  aria-checked={!isDark}
                  onPress={() => setMode('light')}
                  testID="theme-option-light"
                  style={({ pressed }) => [
                    styles.themeOption,
                    !isDark && styles.themeOptionActive,
                    pressed && styles.pressed,
                  ]}
                >
                  <Ionicons
                    name="sunny-outline"
                    size={17}
                    color={!isDark ? colors.forest : colors.inkSoft}
                  />
                  <AppText
                    variant="caption"
                    color={!isDark ? colors.ink : colors.inkSoft}
                    style={!isDark ? styles.themeLabelActive : undefined}
                  >
                    Terang
                  </AppText>
                </Pressable>
                <Pressable
                  accessibilityRole="radio"
                  accessibilityLabel="Mode gelap"
                  accessibilityState={{ selected: isDark, checked: isDark }}
                  aria-checked={isDark}
                  onPress={() => setMode('dark')}
                  testID="theme-option-dark"
                  style={({ pressed }) => [
                    styles.themeOption,
                    isDark && styles.themeOptionActive,
                    pressed && styles.pressed,
                  ]}
                >
                  <Ionicons
                    name="moon-outline"
                    size={17}
                    color={isDark ? colors.forest : colors.inkSoft}
                  />
                  <AppText
                    variant="caption"
                    color={isDark ? colors.ink : colors.inkSoft}
                    style={isDark ? styles.themeLabelActive : undefined}
                  >
                    Gelap
                  </AppText>
                </Pressable>
              </View>
            </View>

            <View style={styles.note}>
              <Ionicons
                name="information-circle-outline"
                size={14}
                color={colors.muted}
              />
              <AppText variant="tiny" color={colors.muted} style={styles.noteText}>
                Citra satelit memuat tile dari Esri World Imagery. Pilihan tema
                mengikuti pilihan sistem hingga Anda menggantinya di sini.
              </AppText>
            </View>
          </ScrollView>
          <DialogFooter>
            <Button
              label="Selesai"
              onPress={close}
              variant="primary"
              style={styles.doneButton}
              testID="map-appearance-done"
            />
          </DialogFooter>
        </DialogShell>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    height: 44,
    minWidth: 44,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    cursor: 'pointer',
    userSelect: 'none',
    ...shadows.subtle,
  },
  triggerHovered: {
    backgroundColor: colors.surfaceMuted,
  },
  triggerLabel: {
    fontFamily: fonts.semibold,
    fontSize: 12.5,
  },
  scroll: {
    flexShrink: 1,
  },
  body: {
    paddingHorizontal: 20,
    paddingBottom: 4,
    gap: 14,
  },
  intro: {
    lineHeight: 17,
  },
  group: {
    gap: 6,
  },
  groupLabel: {
    fontSize: 10,
    letterSpacing: 0.7,
  },
  optionList: {
    gap: 6,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 52,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
    cursor: 'pointer',
    userSelect: 'none',
  },
  optionSelected: {
    borderColor: colors.forest,
    backgroundColor: colors.forestSoft,
  },
  optionIcon: {
    width: 34,
    height: 34,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    flexShrink: 0,
  },
  optionCopy: {
    flex: 1,
    minWidth: 0,
  },
  optionTitle: {
    fontSize: 13.5,
    lineHeight: 18,
  },
  themeRow: {
    flexDirection: 'row',
    gap: 6,
  },
  themeOption: {
    flex: 1,
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
    cursor: 'pointer',
    userSelect: 'none',
  },
  themeOptionActive: {
    borderColor: colors.forest,
    backgroundColor: colors.forestSoft,
  },
  themeLabelActive: {
    fontFamily: fonts.bold,
  },
  note: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 5,
    paddingTop: 2,
  },
  noteText: {
    flex: 1,
    lineHeight: 15,
  },
  doneButton: {
    flex: 1,
  },
  pressed: {
    opacity: 0.78,
  },
});
