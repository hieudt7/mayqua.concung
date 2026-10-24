import { Canvas, useThree } from '@react-three/fiber';
import { CameraController } from '../camera/CameraController';
import { CameraGestures } from '../camera/CameraGestures';
import { HouseScene } from './HouseScene';
import { DevProbe } from './DevProbe';

/** Lets the page take a picture of the room: renders one frame and reads it back in the same task. */
export const captureHandle: { png: (() => string | null) | null } = { png: null };
function CaptureBridge() {
  const { gl, scene, camera } = useThree();
  captureHandle.png = () => {
    try {
      gl.render(scene, camera);
      return gl.domElement.toDataURL('image/png');
    } catch {
      return null;
    }
  };
  return null;
}

/**
 * Real 3D scene with an orthographic camera. `frameloop="demand"` renders only when something changes (state, tween,
 * drag), and DPR is capped for iOS GPUs; shadows are faked with textured quads instead of shadow maps.
 */
export default function DollhouseCanvas() {
  return (
    <Canvas
      orthographic
      flat
      dpr={[1, 1.5]}
      frameloop="demand"
      camera={{ position: [20, 20, 20], zoom: 60, near: 1, far: 120 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      style={{ touchAction: 'none', width: '100%', height: '100%' }}
      aria-label="Ngôi nhà 3D của bé"
    >
      <CameraController />
      <CameraGestures />
      <CaptureBridge />
      <HouseScene />
      {import.meta.env.DEV && <DevProbe />}
    </Canvas>
  );
}
