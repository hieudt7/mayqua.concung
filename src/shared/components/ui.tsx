import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { uiSrc } from '@/shared/lib/assets';

export function IconButton({ icon, label, ...rest }: { icon: 'back' | 'home' | 'next' | 'play' | 'replay'; label: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className="icon-btn" aria-label={label} {...rest}>
      <img src={uiSrc(`buttons/${icon}`)} alt="" draggable={false} />
    </button>
  );
}

export function BackButton({ to }: { to?: string }) {
  const nav = useNavigate();
  return <IconButton icon="back" label="Quay lại" onClick={() => (to ? nav(to) : nav(-1))} />;
}
export function HomeButton() {
  const nav = useNavigate();
  return <IconButton icon="home" label="Về trang chủ" onClick={() => nav('/home')} />;
}

/** Number that eases up to its target. `delay` lets a fly-in effect land before the count starts. */
export function CountUp({ value, delay = 0, duration = 700 }: { value: number; delay?: number; duration?: number }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce || value === from.current) {
      from.current = value;
      setShown(value);
      return;
    }
    const start = from.current;
    let raf = 0;
    const timer = setTimeout(() => {
      const t0 = performance.now();
      const tick = (now: number) => {
        const k = Math.min(1, (now - t0) / duration);
        const eased = 1 - Math.pow(1 - k, 3);
        setShown(Math.round(start + (value - start) * eased));
        if (k < 1) raf = requestAnimationFrame(tick);
        else from.current = value;
      };
      raf = requestAnimationFrame(tick);
    }, delay);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
      from.current = value;
    };
  }, [value, delay, duration]);
  return <>{shown}</>;
}

/** `id="coin-badge"` is the landing target of the coin fly-in effect. */
export function CoinBadge({ amount, delay = 0 }: { amount: number; delay?: number }) {
  return (
    <div className="coin-badge" id="coin-badge" aria-label={`${amount} xu`} role="status">
      <img src={uiSrc('rewards/gold-star')} alt="" />
      <span><CountUp value={amount} delay={delay} /></span>
    </div>
  );
}

/** `fit`: exactly the viewport tall, no page scroll (the content area is expected to scale itself, see FitBox). */
export function Page({ bg = 'soft', fit = false, children }: { bg?: 'soft' | 'clouds' | 'math' | 'alphabet' | 'room' | 'night' | 'beach' | 'space' | 'pier'; fit?: boolean; children: ReactNode }) {
  return <main className={`page bg-${bg}${fit ? ' fit' : ''}`}>{children}</main>;
}
