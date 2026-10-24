import { Suspense } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { BackButton, CoinBadge, Page } from '@/shared/components/ui';
import { selectActiveChild, useProfileStore } from '@/features/onboarding/profileStore';
import { useBalance } from '@/features/economy/economyStore';
import { LetterGlyph, NumberGlyph, ObjectImg } from '@/features/learning/components/Glyph';
import { MINI_GAMES, miniById, type MiniDef } from './registry';

const BG_URL: Record<MiniDef['bg'], string> = {
  alphabet: '/assets/backgrounds/alphabet-1_background.png', night: '/assets/backgrounds/alphabet-2_background.png', clouds: '/assets/backgrounds/alphabet-3_background.png', beach: '/assets/backgrounds/alphabet-4_background.png',
  space: '/assets/backgrounds/math-background_1.png', math: '/assets/backgrounds/math-background_2.png', pier: '/assets/backgrounds/math-background_3.png', room: '/assets/backgrounds/math-background_4.png',
};

function Icon({ icon }: { icon: MiniDef['icon'] }) {
  if (icon.kind === 'letter') return <LetterGlyph letter={String(icon.value)} height={64} />;
  if (icon.kind === 'number') return <NumberGlyph n={Number(icon.value)} height={64} />;
  return <ObjectImg id={String(icon.value)} size={72} />;
}

function Card({ g }: { g: MiniDef }) {
  const nav = useNavigate();
  return (
    <button type="button" onClick={() => nav(`/exercises/${g.id}`)} className="card" style={{ position: 'relative', overflow: 'hidden', display: 'grid', justifyItems: 'center', gap: 6, padding: 0, cursor: 'pointer', minHeight: 150 }}>
      <span aria-hidden style={{ position: 'absolute', inset: 0, backgroundImage: `url(${BG_URL[g.bg]})`, backgroundSize: 'cover', backgroundPosition: 'center', opacity: 0.55 }} />
      <span style={{ position: 'relative', background: '#fff', borderRadius: 22, padding: 10, marginTop: 14, boxShadow: '0 4px 0 rgba(107,74,94,.15)' }}><Icon icon={g.icon} /></span>
      <span style={{ position: 'relative', margin: '0 0 12px', padding: '4px 14px', borderRadius: 8, background: 'linear-gradient(180deg,#c27ad6,#a65bbf)', color: '#fff', fontWeight: 800, fontSize: 'clamp(15px, 3.4vw, 19px)', boxShadow: '0 3px 0 rgba(91,40,112,.35)', textShadow: '0 2px 0 rgba(91,40,112,.4)' }}>{g.title}</span>
    </button>
  );
}

/** /exercises lists the ten exercises; /exercises/:id plays one inside its own page chrome. */
export default function MiniGamesHub() {
  const { gameId } = useParams();
  const child = useProfileStore(selectActiveChild)!;
  const coins = useBalance(child.id);

  if (gameId) {
    const def = miniById(gameId);
    if (!def) return <Navigate to="/exercises" replace />;
    const Game = def.Component;
    return (
      <Suspense fallback={<div style={{ display: 'grid', placeItems: 'center', height: '100%', fontSize: 28, fontWeight: 800 }}>Đang tải…</div>}>
        <Game key={def.id} />
      </Suspense>
    );
  }
  const group = (kit: 'alphabet' | 'math', title: string) => (
    <section style={{ width: '100%', display: 'grid', gap: 10 }}>
      <h2 className="subtitle" style={{ textAlign: 'left', fontWeight: 800, color: 'var(--ink)' }}>{title}</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 170px), 1fr))', gap: 14 }}>
        {MINI_GAMES.filter((g) => g.kit === kit).map((g) => <Card key={g.id} g={g} />)}
      </div>
    </section>
  );
  return (
    <Page bg="clouds">
      <div className="topbar"><BackButton to="/home" /><h1 className="title">Bài tập</h1><CoinBadge amount={coins} /></div>
      <div className="page-center" style={{ maxWidth: 980, alignItems: 'stretch', gap: 18 }}>
        {group('alphabet', 'Bài tập chữ cái')}
        {group('math', 'Bài tập toán')}
      </div>
    </Page>
  );
}
