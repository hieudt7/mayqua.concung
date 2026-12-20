import type { CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { BackButton, CoinBadge, Page } from '@/shared/components/ui';
import { selectActiveChild, useProfileStore } from '@/features/onboarding/profileStore';
import { useBalance } from '@/features/economy/economyStore';
import { isFeatureOn, type Feature } from '@/shared/config/features';

interface GameDef {
  id: string;
  title: string;
  blurb: string;
  route: string;
  /** Card picture, drawn with Codex (scripts/games-ui). */
  img: string;
  tint: string;
  /** Shown only while this feature flag is on (src/shared/config/features.ts). */
  feature?: Feature;
}

const DEEP: Record<string, string> = { 'var(--lilac)': 'var(--lilac-deep)', 'var(--sky)': 'var(--sky-deep)', 'var(--pink)': 'var(--pink-deep)', 'var(--sun)': 'var(--sun-deep)', 'var(--mint)': 'var(--mint-deep)' };

/** Free-play games (no right or wrong answers). Exercises with answers live under /exercises. More games are added here. */
export const GAMES: GameDef[] = [
  { id: 'dollhouse', title: 'Trang trí nhà', blurb: 'Xếp đồ đạc, tô màu tường và sàn cho ngôi nhà của bé', route: '/dollhouse', img: '/assets/games/dollhouse.webp', tint: 'var(--lilac)', feature: 'dollhouse' },
  { id: 'coloring', title: 'Tô màu', blurb: 'Chọn màu và tô những bức tranh xinh xắn', route: '/creative/coloring', img: '/assets/games/coloring.webp', tint: 'var(--sky)' },
  { id: 'nails', title: 'Tiệm Nail', blurb: 'Sơn móng tay, dán hình thật xinh', route: '/creative/nails', img: '/assets/games/nails.webp', tint: 'var(--pink)', feature: 'nails' },
  { id: 'bunny-race', title: 'Thỏ con vượt chướng ngại vật', blurb: 'Thỏ chạy thi, bé trả lời câu hỏi để nhảy qua chướng ngại vật', route: '/games/bunny-race', img: '/assets/games/bunny-race.webp', tint: 'var(--sun)' },
  { id: 'maze', title: 'Mê cung chữ cái', blurb: 'Kéo chữ cái theo đường đi trong khu vườn để về đúng nhà', route: '/games/maze', img: '/assets/games/maze.webp', tint: 'var(--mint)' },
  { id: 'mascot-maze', title: 'Mê cung bánh bao', blurb: 'Kéo bạn Bánh Bao qua mê cung trên đảo mây để về nhà, nhặt thật nhiều sao', route: '/games/mascot-maze', img: '/assets/games/mascot-maze.webp', tint: 'var(--lilac)' },
  { id: 'xep-meo', title: 'Xếp mèo', blurb: 'Kéo các bé mèo vào nằm kín tấm thảm, mỗi bé một chỗ ngủ', route: '/games/xep-meo', img: '/assets/games/xep-meo.webp', tint: 'var(--pink)' },
  { id: 'statue', title: 'Tô tượng', blurb: 'Pha màu, chấm cọ và tô tượng thạch cao 3D', route: '/creative/statue', img: '/assets/games/statue.webp', tint: 'var(--mint)', feature: 'statue' },
];

/** The games to show: those whose feature flag (if any) is on. */
export const visibleGames = (): GameDef[] => GAMES.filter((g) => !g.feature || isFeatureOn(g.feature));

/** /games: the list of games. */
export default function GamesHub() {
  const nav = useNavigate();
  const child = useProfileStore(selectActiveChild)!;
  const coins = useBalance(child.id);
  return (
    <Page bg="clouds">
      <div className="topbar"><BackButton to="/home" /><h1 className="title">Trò chơi</h1><CoinBadge amount={coins} /></div>
      <div className="page-center" style={{ maxWidth: 1120, alignItems: 'stretch', gap: 18 }}>
        <div className="games-grid">
          {visibleGames().map((g) => (
            <button key={g.id} type="button" className="game-card" onClick={() => nav(g.route)} style={{ '--tint': g.tint, '--deep': DEEP[g.tint] ?? 'var(--lilac-deep)' } as CSSProperties}>
              <span className="game-card__art">
                <img src={g.img} alt="" loading="lazy" decoding="async" />
                <span className="game-card__play" aria-hidden>▶</span>
              </span>
              <span className="game-card__body">
                <span className="game-card__title">{g.title}</span>
                <span className="game-card__blurb">{g.blurb}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </Page>
  );
}
