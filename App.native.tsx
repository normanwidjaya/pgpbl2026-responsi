import React from 'react';
import { StyleSheet } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as Location from 'expo-location';

import WebWorkspace from './src/dom/WebWorkspace';
import type { DeviceLocationResult } from './src/dom/deviceLocation';

/**
 * Expo Go / native entry point.
 *
 * The workspace is a web-first React Native Web app (Leaflet needs `document`,
 * CSS custom properties, etc.). It therefore runs inside a DOM component
 * WebView on native instead of being re-implemented with native views.
 *
 * The web build keeps using the plain `App.tsx`; Metro prefers this file for
 * Android and iOS only (`App.native.tsx`).
 */

/** Reads the device position natively; the result travels over the DOM bridge. */
async function getDevicePosition(): Promise<DeviceLocationResult> {
  try {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (!permission.granted) {
      return { ok: false, reason: 'permission' };
    }
    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    return {
      ok: true,
      position: {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      },
    };
  } catch {
    return { ok: false, reason: 'unavailable' };
  }
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
        <WebWorkspace
          getDevicePosition={getDevicePosition}
          dom={{ style: styles.web }}
        />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F2EFE6',
  },
  web: {
    flex: 1,
    backgroundColor: '#F2EFE6',
  },
});
