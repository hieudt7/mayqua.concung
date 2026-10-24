import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const W = 360;
const H = 84;

/** Screen-sized text pill drawn into a canvas texture on a sprite (no DOM, so nothing to unmount inside the R3F tree). */
export function RoomLabel({ text, position }: { text: string; position: [number, number, number] }) {
  const sprite = useRef<THREE.Sprite>(null);
  const texture = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = W * 2;
    c.height = H * 2;
    const g = c.getContext('2d')!;
    g.scale(2, 2);
    g.fillStyle = '#ffffff';
    g.shadowColor = 'rgba(107,74,94,0.25)';
    g.shadowBlur = 6;
    g.shadowOffsetY = 3;
    g.beginPath();
    g.roundRect(8, 6, W - 16, H - 18, 28);
    g.fill();
    g.shadowColor = 'transparent';
    g.fillStyle = '#6b4a5e';
    g.font = '800 38px "Baloo 2", system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, W / 2, (H - 12) / 2 + 6);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [text]);
  useEffect(() => () => texture.dispose(), [texture]);

  // Keep the label a constant on-screen size whatever the ortho zoom is.
  useFrame(({ camera }) => {
    const z = (camera as THREE.OrthographicCamera).zoom || 60;
    sprite.current?.scale.set((W * 0.55) / z, (H * 0.55) / z, 1);
  });

  return (
    <sprite ref={sprite} position={position} renderOrder={10}>
      <spriteMaterial map={texture} transparent depthTest={false} toneMapped={false} />
    </sprite>
  );
}
