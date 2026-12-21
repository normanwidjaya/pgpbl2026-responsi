import type React from 'react';
import type Ionicons from '@expo/vector-icons/Ionicons';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

/** Icon paired with each source layer; unknown future layers get a stack. */
export function getCaseStudyLayerIcon(layerId: string): IoniconName {
  if (layerId === 'genangan') return 'water-outline';
  if (layerId === 'pertanian') return 'leaf-outline';
  if (layerId === 'permukiman') return 'home-outline';
  return 'layers-outline';
}

/** Short role label for a layer's polygon count, e.g. "447 poligon". */
export function getCaseStudyPolygonCountLabel(count: number): string {
  return `${new Intl.NumberFormat('id-ID').format(count)} poligon`;
}
