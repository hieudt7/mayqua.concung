import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { BackButton, CoinBadge, Page } from '@/shared/components/ui';
import { useCompanion } from '@/features/companion/CompanionProvider';
import { selectActiveChild, useProfileStore } from '@/features/onboarding/profileStore';
import { useBalance } from '@/features/economy/economyStore';
import { PAGE_INDEX } from './data/pages';
import { usePageDoc } from './data/usePageDoc';
import { RegionCanvas } from './painting/RegionCanvas';
import { emptyState, ratioOf } from './painting/ops';
import type { ArtState } from './painting/types';
import { draftKey, useCreativeStore } from './store/creativeStore';
import { SPEECH } from '@/features/companion/speech';

/** /creative/coloring: pick any picture, in any order. */
export default function ColoringGallery() {
  const nav = useNavigate();
  const child = useProfileStore(selectActiveChild)!;
  const coins = useBalance(child.id);
  const mine = useCreativeStore((s) => s.byChild[child.id]);
  const { say, silence } = useCompanion();
  useEffect(() => {
    say(SPEECH.creative.coloring.gallery, 'QUESTION_START');
    return silence;
  }, [say, silence]);
  return (
    <Page bg="clouds">
      <div className="topbar">
        <BackButton to="/games" />
        <h1 className="title">Tô màu</h1>
        <button type="button" className="btn sky" onClick={() => nav('/creative/album')}>🖼️ Album</button>
        <CoinBadge amount={coins} />
      </div>
      <div className="page-center" style={{ maxWidth: 980, alignItems: 'stretch' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 220px), 1fr))', gap: 16 }}>
          {PAGE_INDEX.map((p) => <PageCard key={p.id} id={p.id} title={p.title} state={mine?.drafts[draftKey('coloring', p.id)]?.state} done={!!mine?.album.some((x) => x.kind === 'coloring' && x.refId === p.id)} draft={!!mine?.drafts[draftKey('coloring', p.id)]} />)}
        </div>
      </div>
    </Page>
  );
}

function PageCard({ id, title, state, done, draft }: { id: string; title: string; state?: ArtState; done: boolean; draft: boolean }) {
  const nav = useNavigate();
  const doc = usePageDoc(id);
  return (
    <button type="button" className="card" onClick={() => nav(`/creative/coloring/${id}`)} aria-label={`Tô ${title}`} style={{ position: 'relative', display: 'grid', gap: 8, padding: 10, cursor: 'pointer', justifyItems: 'center' }}>
      <div style={{ width: '100%', aspectRatio: doc ? String(ratioOf(doc)) : '4 / 3', borderRadius: 18, overflow: 'hidden', background: '#fff' }}>{doc && <RegionCanvas doc={doc} state={state ?? emptyState()} readOnly />}</div>
      <span style={{ fontWeight: 800, fontSize: 20 }}>{title}</span>
      {(done || draft) && <span aria-hidden style={{ position: 'absolute', top: 6, right: 10, fontSize: 26 }}>{done ? '⭐' : '✏️'}</span>}
    </button>
  );
}
