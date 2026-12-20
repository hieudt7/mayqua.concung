import { useNavigate } from 'react-router-dom';
import { BackButton, Page } from '@/shared/components/ui';
import { selectActiveChild, useProfileStore } from '@/features/onboarding/profileStore';
import { useEconomyStore } from '@/features/economy/economyStore';
import { Mascot } from '@/features/companion/components/Mascot';
import { FurnitureThumb } from '@/features/dollhouse/components/FurnitureThumb';
import { localHouseRepository } from '@/features/dollhouse/services/housePersistence';
import { furnitureCatalog, mascotCatalog } from '@/features/shop/catalog';
import { isFeatureOn } from '@/shared/config/features';

/** Ownership list. Furniture can be placed any number of times once owned (MVP rule); stowing never removes ownership. */
export default function InventoryPage() {
  const nav = useNavigate();
  const child = useProfileStore(selectActiveChild)!;
  const owned = useEconomyStore((s) => s.inventory[child.id] ?? []);
  const placed = localHouseRepository.load(child.id)?.placements ?? [];
  const count = (id: string) => placed.filter((p) => p.furnitureId === id).length;
  const furniture = furnitureCatalog.filter((f) => owned.includes(f.id));
  const mascots = mascotCatalog; // every companion is unlocked

  return (
    <Page bg="clouds">
      <div className="topbar"><BackButton to="/home" /><h1 className="title">Túi đồ</h1><span /></div>
      <div className="page-center" style={{ maxWidth: 980 }}>
        <h2 className="subtitle">Nội thất ({furniture.length})</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: 16, width: '100%' }}>
          {furniture.map((f) => (
            <div key={f.id} className="card" style={{ display: 'grid', justifyItems: 'center', gap: 4 }}>
              <FurnitureThumb furnitureId={f.id} size={110} />
              <strong style={{ fontSize: 22 }}>{f.name}</strong>
              <span className="subtitle" style={{ fontSize: 16 }}>Đang đặt: {count(f.id)}</span>
            </div>
          ))}
        </div>
        <h2 className="subtitle">Bạn đồng hành ({mascots.length})</h2>
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', justifyContent: 'center' }}>
          {mascots.map((m) => (
            <div key={m.id} className="card" style={{ display: 'grid', justifyItems: 'center' }}>
              <Mascot mascot={m.id} size={110} fps={6} />
              <strong style={{ fontSize: 22 }}>{m.name}</strong>
            </div>
          ))}
        </div>
        {isFeatureOn('dollhouse') && <button type="button" className="btn big lilac" onClick={() => nav('/dollhouse')}>Đặt đồ trong nhà</button>}
      </div>
    </Page>
  );
}
