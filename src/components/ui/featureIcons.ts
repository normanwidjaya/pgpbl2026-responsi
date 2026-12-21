import type { ComponentProps } from 'react';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { FeatureType } from '../../domain/feature';

type MdiName = ComponentProps<typeof MaterialCommunityIcons>['name'];

/** Material Design Community icons that match the three geometry types. */
export const FEATURE_ICONS: Record<FeatureType, MdiName> = {
  point: 'map-marker',
  polyline: 'vector-polyline',
  polygon: 'vector-polygon',
};

/** Icons for the "Tambah objek" action cards. */
export const FEATURE_ACTION_ICONS: Record<FeatureType, MdiName> = {
  point: 'map-marker-plus',
  polyline: 'vector-polyline',
  polygon: 'vector-polygon',
};

export type { MdiName };
