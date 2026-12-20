import { BackButton } from '@/shared/components/ui';

/** Where scripts/sync-xep-meo.sh puts the web build of the cat puzzle (Catmino). Kept out of /games/ so it never shadows this route. */
export const XEP_MEO_SRC = '/embed/xep-meo/index.html';

/**
 * /games/xep-meo: "Xếp mèo", the cat-placing puzzle from the game-meow-meow repo, run unchanged in a full-screen frame.
 * The game keeps its own progress (localStorage "catmino-save", same origin) and its own sound and menus; this page only
 * adds a way back to the games list.
 */
export default function XepMeoPage() {
  return (
    <div style={{ position: 'fixed', inset: 0, background: '#CF925B' }}>
      <iframe title="Xếp mèo" src={XEP_MEO_SRC} allow="autoplay; fullscreen" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }} />
      <div style={{ position: 'absolute', left: 'max(8px, env(safe-area-inset-left))', bottom: 'max(8px, env(safe-area-inset-bottom))', zIndex: 1 }}>
        <BackButton to="/games" />
      </div>
    </div>
  );
}
