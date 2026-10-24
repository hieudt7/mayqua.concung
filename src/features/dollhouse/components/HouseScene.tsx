import { FLOOR_HEIGHT } from '../house';
import { useDollhouseStore } from '../stores/dollhouseStore';
import { RoomScene } from './RoomScene';

/** A tower of single-room floors. Tapping a floor in the house view opens its room. */
export function HouseScene() {
  const house = useDollhouseStore((s) => s.house);
  const camera = useDollhouseStore((s) => s.camera);
  // inside a room only that floor is drawn, so the floors above and below never block the view
  const unlocked = house.floors.filter((f) => f.unlocked && (camera.mode !== 'ROOM' || f.rooms.some((r) => r.id === camera.selectedRoomId)));
  const [w, d] = house.floors[0]?.rooms[0]?.size ?? [5, 4];

  return (
    <>
      <ambientLight intensity={1.25} />
      <hemisphereLight args={['#fff7ee', '#c9d6f2', 0.5]} />
      <directionalLight position={[8, 14, 6]} intensity={1.7} />
      {/* plinth the whole tower stands on */}
      {camera.mode === 'HOUSE' && (
      <mesh position={[0, -0.75, 0]}>
        <boxGeometry args={[w + 1.2, 0.5, d + 1.2]} />
        <meshStandardMaterial color="#f3dfe8" roughness={1} />
      </mesh>
      )}
      {unlocked.map((f) => (
        <group key={f.id} position={[0, (f.level - 1) * FLOOR_HEIGHT, 0]}>
          {f.rooms.map((r) => (
            <RoomScene key={r.id} room={r} level={f.level} />
          ))}
        </group>
      ))}
    </>
  );
}
