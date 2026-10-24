import { useMemo, useRef, useState } from 'react';
import { BackButton, CoinBadge, Page } from '@/shared/components/ui';
import { selectActiveChild, useProfileStore } from '@/features/onboarding/profileStore';
import { useBalance, useEconomyStore } from '@/features/economy/economyStore';
import { useCompanion } from '@/features/companion/CompanionProvider';
import { Mascot } from '@/features/companion/components/Mascot';
import { FurnitureThumb } from '@/features/dollhouse/components/FurnitureThumb';
import { celebrateAt } from '@/shared/fx/fx';
import { furnitureCatalog, mascotCatalog, type CatalogItem } from './catalog';

type Tab = 'furniture' | 'mascot';
const ERRORS: Record<string, string> = {
  insufficient_funds: 'Chưa đủ xu rồi, mình học thêm để có xu nhé!',
  already_owned: 'Bé đã có món này rồi!',
  unknown_item: 'Không tìm thấy món này.',
  invalid_amount: 'Có lỗi nhỏ, bé thử lại nhé.',
};

export default function ShopPage() {
  const child = useProfileStore(selectActiveChild)!;
  const grantMascot = useProfileStore((s) => s.grantMascot);
  const coins = useBalance(child.id);
  const owned = useEconomyStore((s) => s.inventory[child.id] ?? []);
  const buy = useEconomyStore((s) => s.buy);
  const { emit } = useCompanion();
  const [tab, setTab] = useState<Tab>('furniture');
  const [confirming, setConfirming] = useState<CatalogItem | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  // One idempotency key per confirmation dialog: a double-tap on "Mua" can never charge twice.
  const idemKey = useRef<string>('');

  const items = useMemo<CatalogItem[]>(() => (tab === 'furniture' ? furnitureCatalog.filter((f) => f.price > 0) : mascotCatalog), [tab]);

  const open = (item: CatalogItem) => {
    idemKey.current = `buy:${child.id}:${item.id}:${globalThis.crypto?.randomUUID?.() ?? Date.now()}`;
    setMessage(null);
    setConfirming(item);
  };
  const confirm = () => {
    if (!confirming) return;
    const r = buy({ childId: child.id, itemId: confirming.id, idempotencyKey: idemKey.current });
    if (r.ok) {
      if (confirming.kind === 'mascot') grantMascot(child.id, confirming.id);
      emit('ITEM_PURCHASED');
      celebrateAt(window.innerWidth / 2, window.innerHeight / 2);
      setMessage({ ok: true, text: `Bé đã mua ${confirming.name}!` });
    } else {
      setMessage({ ok: false, text: ERRORS[r.error] ?? 'Chưa mua được.' });
    }
    setConfirming(null);
  };

  return (
    <Page bg="clouds">
      <div className="topbar"><BackButton to="/home" /><h1 className="title">Cửa hàng</h1><CoinBadge amount={coins} /></div>
      <div className="page-center" style={{ maxWidth: 980 }}>
        <div role="tablist" style={{ display: 'flex', gap: 12 }}>
          <button role="tab" aria-selected={tab === 'furniture'} className={`btn ${tab === 'furniture' ? 'lilac' : 'ghost'}`} onClick={() => setTab('furniture')}>Nội thất</button>
          <button role="tab" aria-selected={tab === 'mascot'} className={`btn ${tab === 'mascot' ? 'lilac' : 'ghost'}`} onClick={() => setTab('mascot')}>Bạn đồng hành</button>
        </div>
        {message && <p role="status" className="card pop" style={{ fontWeight: 800, fontSize: 24, background: message.ok ? '#effaf5' : '#fff0f0' }}>{message.text}</p>}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 18, width: '100%' }}>
          {items.map((item) => {
            const has = owned.includes(item.id);
            const afford = coins >= item.price;
            return (
              <div key={item.id} className="card" style={{ display: 'grid', justifyItems: 'center', gap: 8 }}>
                {item.kind === 'furniture' ? <FurnitureThumb furnitureId={item.id} size={120} /> : <Mascot mascot={item.id} size={120} fps={6} />}
                <strong style={{ fontSize: 24 }}>{item.name}</strong>
                {has ? (
                  <span className="btn ghost" aria-label="Đã có" style={{ pointerEvents: 'none' }}>✓ Đã có</span>
                ) : (
                  <button type="button" className={`btn ${afford ? 'sun' : 'ghost'}`} onClick={() => open(item)} aria-label={`Mua ${item.name} giá ${item.price} xu`}>
                    ⭐ {item.price}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
      {confirming && (
        <div role="dialog" aria-modal="true" aria-labelledby="buy-title" style={{ position: 'fixed', inset: 0, background: 'rgba(107,74,94,0.45)', display: 'grid', placeItems: 'center', padding: 20 }}>
          <div className="card pop" style={{ maxWidth: 460, display: 'grid', gap: 14, justifyItems: 'center', textAlign: 'center' }}>
            <h2 id="buy-title" className="title" style={{ fontSize: 30 }}>Mua {confirming.name}?</h2>
            <p className="subtitle">Giá {confirming.price} xu — bé đang có {coins} xu.</p>
            <div style={{ display: 'flex', gap: 12 }}>
              <button type="button" className="btn ghost" onClick={() => setConfirming(null)}>Để sau</button>
              <button type="button" className="btn mint" onClick={confirm}>Mua</button>
            </div>
          </div>
        </div>
      )}
    </Page>
  );
}
