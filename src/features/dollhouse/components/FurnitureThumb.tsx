import { useEffect, useState } from 'react';
import { findFurniture } from '@/features/shop/catalog';
import { furnitureThumbnail } from './furnitureThumbnails';

/** Rendered preview of the procedural 3D model; falls back to the item's colour chip if WebGL is unavailable. */
export function FurnitureThumb({ furnitureId, variantId = 'c0', size = 96 }: { furnitureId: string; variantId?: string; size?: number }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    setUrl(furnitureThumbnail(furnitureId, variantId, Math.max(96, size * 2)));
  }, [furnitureId, variantId, size]);
  if (!url) {
    const hex = findFurniture(furnitureId)?.colors[0].hex ?? '#ffb3cf';
    return <div aria-hidden style={{ width: size, height: size, borderRadius: 20, background: hex }} />;
  }
  return <img src={url} alt="" width={size} height={size} style={{ width: size, height: size }} draggable={false} />;
}
