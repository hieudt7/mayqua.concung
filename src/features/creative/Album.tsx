import { useEffect, useState } from 'react';
import { BackButton, CoinBadge, Page } from '@/shared/components/ui';
import { useCompanion } from '@/features/companion/CompanionProvider';
import { selectActiveChild, useProfileStore } from '@/features/onboarding/profileStore';
import { useBalance } from '@/features/economy/economyStore';
import { buildNailDoc } from './data/nails';
import { usePageDoc } from './data/usePageDoc';
import type { ArtDocument } from './painting/types';
import { ratioOf } from './painting/ops';
import { RegionCanvas } from './painting/RegionCanvas';
import { useCreativeStore, type AlbumEntry } from './store/creativeStore';
import { Sheet } from './ui/controls';
import { SPEECH } from '@/features/companion/speech';

function Thumb({ doc, state }: { doc: ArtDocument | undefined | null; state: AlbumEntry['state'] }) {
  return <div style={{ width: '100%', aspectRatio: doc ? String(ratioOf(doc)) : '4 / 3', borderRadius: 18, overflow: 'hidden' }}>{doc && <RegionCanvas doc={doc} state={state} readOnly />}</div>;
}
const NailThumb = ({ a }: { a: AlbumEntry }) => <Thumb doc={buildNailDoc(a.hand ?? 'right', a.shape ?? 'round')} state={a.state} />;
const PageThumb = ({ a }: { a: AlbumEntry }) => <Thumb doc={usePageDoc(a.refId)} state={a.state} />;

/** /creative/album: everything the child saved. */
export default function Album() {
  const child = useProfileStore(selectActiveChild)!;
  const coins = useBalance(child.id);
  const album = useCreativeStore((s) => s.byChild[child.id]?.album ?? []);
  const [asking, setAsking] = useState<AlbumEntry | null>(null);
  const { say, silence } = useCompanion();
  useEffect(() => {
    say(album.length ? SPEECH.creative.album.some : SPEECH.creative.album.empty, 'QUESTION_START');
    return silence;
  }, [say, silence, album.length]);
  return (
    <Page bg="clouds">
      <div className="topbar"><BackButton to="/games" /><h1 className="title">Album của bé</h1><CoinBadge amount={coins} /></div>
      <div className="page-center" style={{ maxWidth: 980, alignItems: 'stretch' }}>
        {album.length === 0 && <p className="subtitle">Chưa có tranh nào. Bé hãy tô màu hoặc sơn móng rồi bấm "Xong" nhé!</p>}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 200px), 1fr))', gap: 16 }}>
          {album.map((a) => {
            return (
              <div key={a.id} className="card" style={{ position: 'relative', display: 'grid', gap: 8, padding: 10, justifyItems: 'center' }}>
                {a.kind === 'statue' ? <img src={a.image} alt={a.title} style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', borderRadius: 18 }} /> : a.kind === 'nails' ? <NailThumb a={a} /> : <PageThumb a={a} />}
                <span style={{ fontWeight: 800 }}>{a.title}</span>
                <button type="button" aria-label={`Xóa ${a.title}`} onClick={() => setAsking(a)} style={{ position: 'absolute', top: 6, right: 6, width: 40, height: 40, borderRadius: '50%', border: 0, background: '#fff', boxShadow: '0 3px 8px rgba(0,0,0,.15)', fontSize: 20, cursor: 'pointer' }}>🗑️</button>
              </div>
            );
          })}
        </div>
      </div>
      {asking && (
        <Sheet title="Bỏ tranh này khỏi album?" tone="reveal">
          <div className="row-wrap" style={{ gap: 12 }}>
            <button type="button" className="btn ghost" autoFocus onClick={() => setAsking(null)}>Giữ lại</button>
            <button type="button" className="btn mint" onClick={() => { useCreativeStore.getState().removeAlbum(child.id, asking.id); setAsking(null); }}>Bỏ đi</button>
          </div>
        </Sheet>
      )}
    </Page>
  );
}
