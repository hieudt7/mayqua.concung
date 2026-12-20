import { useNavigate } from 'react-router-dom';
import { BackButton, CoinBadge, Page } from '@/shared/components/ui';
import { selectActiveChild, useProfileStore } from '@/features/onboarding/profileStore';
import { useBalance } from '@/features/economy/economyStore';

interface GameDef {
  id: string;
  title: string;
  blurb: string;
  route: string;
  emoji: string;
  tint: string;
}

/** Free-play games (no right or wrong answers). Exercises with answers live under /exercises. More games are added here. */
export const GAMES: GameDef[] = [
  { id: 'dollhouse', title: 'Trang trí nhà', blurb: 'Xếp đồ đạc, tô màu tường và sàn cho ngôi nhà của bé', route: '/dollhouse', emoji: '🏠', tint: 'var(--lilac)' },
  { id: 'coloring', title: 'Tô màu', blurb: 'Chọn màu và tô những bức tranh xinh xắn', route: '/creative/coloring', emoji: '🎨', tint: 'var(--sky)' },
  { id: 'nails', title: 'Tiệm Nail', blurb: 'Sơn móng tay, dán hình thật xinh', route: '/creative/nails', emoji: '💅', tint: 'var(--pink)' },
  { id: 'bunny-race', title: 'Thỏ con vượt chướng ngại vật', blurb: 'Thỏ chạy thi, bé trả lời câu hỏi để nhảy qua chướng ngại vật', route: '/games/bunny-race', emoji: '🐰', tint: 'var(--sun)' },
  { id: 'maze', title: 'Mê cung chữ cái', blurb: 'Kéo chữ cái theo đường đi trong khu vườn để về đúng nhà', route: '/games/maze', emoji: '🏡', tint: 'var(--mint)' },
  { id: 'mascot-maze', title: 'Mê cung bánh bao', blurb: 'Kéo bạn Bánh Bao qua mê cung trên đảo mây để về nhà, nhặt thật nhiều sao', route: '/games/mascot-maze', emoji: '🥟', tint: 'var(--lilac)' },
  { id: 'xep-meo', title: 'Xếp mèo', blurb: 'Kéo các bé mèo vào nằm kín tấm thảm, mỗi bé một chỗ ngủ', route: '/games/xep-meo', emoji: '🐱', tint: 'var(--pink)' },
  { id: 'statue', title: 'Tô tượng', blurb: 'Pha màu, chấm cọ và tô tượng thạch cao 3D', route: '/creative/statue', emoji: '🗿', tint: 'var(--mint)' },
];

/** /games: the list of games. */
export default function GamesHub() {
  const nav = useNavigate();
  const child = useProfileStore(selectActiveChild)!;
  const coins = useBalance(child.id);
  return (
    <Page bg="clouds">
      <div className="topbar"><BackButton to="/home" /><h1 className="title">Trò chơi</h1><CoinBadge amount={coins} /></div>
      <div className="page-center" style={{ maxWidth: 980, alignItems: 'stretch', gap: 18 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 280px))', justifyContent: 'center', gap: 16 }}>
          {GAMES.map((g) => (
            <button key={g.id} type="button" className="card" onClick={() => nav(g.route)} style={{ display: 'grid', justifyItems: 'center', gap: 8, padding: 18, cursor: 'pointer', background: g.tint, minHeight: 200 }}>
              <span aria-hidden style={{ fontSize: 84, lineHeight: 1 }}>{g.emoji}</span>
              <span style={{ fontSize: 'clamp(22px, 4vw, 28px)', fontWeight: 800 }}>{g.title}</span>
              <span className="subtitle" style={{ fontSize: 15 }}>{g.blurb}</span>
            </button>
          ))}
        </div>
      </div>
    </Page>
  );
}
