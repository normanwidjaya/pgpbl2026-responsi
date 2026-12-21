'use dom';

import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans';
import {
  JetBrainsMono_400Regular,
  JetBrainsMono_500Medium,
} from '@expo-google-fonts/jetbrains-mono';
import { MapWorkspace } from '../screens/MapWorkspace';
import { BrandMark } from '../components/BrandMark';
import { colors } from '../theme/tokens';
import { ThemeProvider, useTheme } from '../theme/ThemeProvider';
import type { DevicePositionGetter } from './deviceLocation';
import '../styles/global.css';

// Keep the native splash visible until fonts are ready. On web this resolves
// immediately; any unsupported-platform rejection is intentionally ignored.
void SplashScreen.preventAutoHideAsync().catch(() => undefined);

type WebWorkspaceProps = {
  /** WebView props supplied by the Expo DOM component wrapper. */
  dom?: import('expo/dom').DOMProps;
  getDevicePosition?: DevicePositionGetter;
};

/**
 * The complete PetaKerja workspace. The same component tree is rendered by
 * `App.tsx` on the web and, on Android/iOS (Expo Go), inside an Expo DOM
 * component WebView via `App.native.tsx`.
 */
export default function WebWorkspace({ getDevicePosition }: WebWorkspaceProps) {
  const [fontsLoaded, fontError] = useFonts({
    ...Ionicons.font,
    ...MaterialCommunityIcons.font,
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
    JetBrainsMono_400Regular,
    JetBrainsMono_500Medium,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      void SplashScreen.hideAsync().catch(() => undefined);
    }
  }, [fontsLoaded, fontError]);

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <WorkspaceGate
          ready={fontsLoaded || Boolean(fontError)}
          getDevicePosition={getDevicePosition}
        />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

/**
 * Fonts are loaded before the workspace mounts, but the theme provider and
 * status bar stay mounted throughout so the boot splash already follows the
 * saved light/dark choice.
 */
function WorkspaceGate({
  ready,
  getDevicePosition,
}: {
  ready: boolean;
  getDevicePosition?: DevicePositionGetter;
}) {
  const { mode } = useTheme();

  if (!ready) {
    return (
      <View style={styles.boot}>
        <BrandMark size={64} />
      </View>
    );
  }

  return (
    <>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <MapWorkspace getDevicePosition={getDevicePosition} />
    </>
  );
}

const styles = StyleSheet.create({
  boot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.canvas,
  },
});
