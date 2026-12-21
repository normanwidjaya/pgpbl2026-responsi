import React, { type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AppText } from '../ui/AppText';
import { IconButton } from '../ui/IconButton';
import { colors, radii, shadows } from '../../theme/tokens';

interface DialogShellProps {
  onClose: () => void;
  children: ReactNode;
  variant?: 'center' | 'sheet';
  maxWidth?: number;
  testID?: string;
  closeDisabled?: boolean;
}

/**
 * Shared modal surface. Dialogs are compact centered cards by default; the
 * sheet variant docks a dialog to the bottom on phone/tablet widths.
 */
export function DialogShell({
  onClose,
  children,
  variant = 'center',
  maxWidth = 460,
  testID,
  closeDisabled = false,
}: DialogShellProps) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isDesktop = width >= 1024;
  const useSheet = variant === 'sheet' && !isDesktop;

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => {
        if (!closeDisabled) onClose();
      }}
    >
      <View
        style={[
          styles.overlay,
          useSheet ? styles.overlaySheet : styles.overlayCenter,
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Tutup dialog"
          onPress={() => {
            if (!closeDisabled) onClose();
          }}
          style={StyleSheet.absoluteFill}
        />
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[
            styles.keyboardWrap,
            useSheet ? styles.keyboardWrapSheet : styles.keyboardWrapCenter,
          ]}
        >
          <View
            accessibilityViewIsModal
            testID={testID}
            style={[
              styles.card,
              useSheet ? styles.cardSheet : styles.cardCenter,
              {
                maxWidth: useSheet ? Math.min(maxWidth + 140, 660) : maxWidth,
                maxHeight: useSheet
                  ? Math.max(260, height - Math.max(insets.top, 12) - 24)
                  : Math.min(840, Math.max(300, height - 32)),
                paddingBottom: useSheet
                  ? Math.max(insets.bottom, 10)
                  : Math.max(insets.bottom, 0),
              },
            ]}
          >
            {children}
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

interface DialogHeaderProps {
  title: string;
  eyebrow?: string;
  icon?: ReactNode;
  iconBackground?: string;
  onClose: () => void;
  closeDisabled?: boolean;
}

export function DialogHeader({
  title,
  eyebrow,
  icon,
  iconBackground = colors.forestSoft,
  onClose,
  closeDisabled = false,
}: DialogHeaderProps) {
  return (
    <View style={styles.header}>
      {icon ? (
        <View style={[styles.headerIcon, { backgroundColor: iconBackground }]}>
          {icon}
        </View>
      ) : null}
      <View style={styles.headerCopy}>
        {eyebrow ? (
          <AppText variant="eyebrow" color={colors.muted}>
            {eyebrow}
          </AppText>
        ) : null}
        <AppText variant="heading" color={colors.ink} style={styles.headerTitle}>
          {title}
        </AppText>
      </View>
      <IconButton
        icon={<Ionicons name="close" size={19} color={colors.inkSoft} />}
        accessibilityLabel="Tutup dialog"
        onPress={onClose}
        variant="plain"
        size={36}
        disabled={closeDisabled}
        testID="dialog-close"
      />
    </View>
  );
}

interface DialogFooterProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function DialogFooter({ children, style }: DialogFooterProps) {
  return <View style={[styles.footer, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: colors.scrim,
  },
  overlayCenter: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  overlaySheet: {
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  keyboardWrap: {
    width: '100%',
    alignItems: 'center',
  },
  keyboardWrapCenter: {
    justifyContent: 'center',
  },
  keyboardWrapSheet: {
    justifyContent: 'flex-end',
  },
  card: {
    width: '100%',
    backgroundColor: colors.surface,
    overflow: 'hidden',
    ...shadows.floating,
  },
  cardCenter: {
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardSheet: {
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: colors.border,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 12,
    flexShrink: 0,
  },
  headerIcon: {
    width: 36,
    height: 36,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  headerCopy: {
    flex: 1,
    minWidth: 0,
  },
  headerTitle: {
    marginTop: 1,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 16,
    flexShrink: 0,
  },
});
