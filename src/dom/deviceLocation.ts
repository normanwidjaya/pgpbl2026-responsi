/**
 * Bridge types for the device location button in the native (Expo Go) shell.
 *
 * Inside the `'use dom'` workspace the code runs in a WebView, where the
 * browser geolocation API is not guaranteed to be available. The native shell
 * therefore passes a function prop ("native action") that reads the position
 * with `expo-location` and returns a plain, serializable result.
 *
 * On the web (`App.tsx`) this bridge is absent and `MapWorkspace` falls back
 * to the existing `expo-location` web implementation.
 */

export interface DevicePosition {
  latitude: number;
  longitude: number;
}

export type DeviceLocationResult =
  | { ok: true; position: DevicePosition }
  | { ok: false; reason: 'permission' | 'unavailable' };

/** Async, serializable "native action" passed from the native App shell. */
export type DevicePositionGetter = () => Promise<DeviceLocationResult>;
