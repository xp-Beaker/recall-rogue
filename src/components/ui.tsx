import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { RARITY_ICON } from '../data/relics';
import { formatNumber } from '../engine/scaling';
import type { RelicRarity } from '../types/game';

export const FIELD =
  'min-h-[44px] rounded border border-line-strong bg-surface px-3 py-2 text-base text-fg placeholder:text-fg-muted';

// 次にやる操作は primary（--accent塗り）を画面に1つだけ置く。選択中（aria-pressed）は --fg で反転する。
// 下辺を厚くしたベベル（.btn-bevel）で、押すと2px沈む
export function Button({
  primary,
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { primary?: boolean }) {
  return (
    <button
      type="button"
      className={`btn-bevel inline-flex min-h-[44px] items-center justify-center gap-2 rounded border px-4 py-2 text-center leading-tight disabled:cursor-not-allowed disabled:opacity-50 aria-pressed:border-fg aria-pressed:bg-fg aria-pressed:font-bold aria-pressed:text-bg ${
        primary
          ? 'border-accent border-b-[color-mix(in_srgb,var(--accent),#000_45%)] bg-accent font-bold text-accent-fg enabled:hover:brightness-110 enabled:active:brightness-95'
          : 'border-line-strong text-fg [&:enabled:not([aria-pressed=true])]:hover:bg-surface-raised [&:enabled:not([aria-pressed=true])]:active:bg-line'
      } ${className}`}
      {...props}
    />
  );
}

// レア度は色に加えて記号と名前を併記する（WCAG 1.4.1）。色の組は index.css の --r-*
export function rarityClass(rarity: RelicRarity): string {
  return `rarity-${rarity}`;
}

export function RarityBadge({ rarity, label }: { rarity: RelicRarity; label: string }) {
  return (
    <span className={`rarity-label ${rarityClass(rarity)}`}>
      <span aria-hidden>{RARITY_ICON[rarity]}</span>
      {label}
    </span>
  );
}

// 全幅CTAと、最後の1個だけ落ちる並びを作らない選択肢グリッド（index.css の .choice-grid）
export function ChoiceGrid({ count, children }: { count: number; children: ReactNode }) {
  return (
    <div className="choice-grid" data-count={count}>
      {children}
    </div>
  );
}

const SWIPE_CLOSE_PX = 80;

// variant: sheet（設定・Forge等。スマホは下端のボトムシート）／center（結果・確認など背景操作を止める中央モーダル）
// drawer: PCでは右端に寄せる。スマホではボトムシート
export function Modal({
  title,
  onClose,
  drawer,
  variant = 'sheet',
  children,
}: {
  title: string;
  onClose?: () => void;
  drawer?: boolean;
  variant?: 'sheet' | 'center';
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const drag = useRef<{ startY: number; dy: number } | null>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || dialog.open) return;
    dialog.showModal();
    // Spaceの連打でボタンを押さないよう、最初のフォーカスは枠に置く
    dialog.focus();
  }, []);

  // 上部ハンドルの下方向ドラッグで閉じる（代替の1タップ手段は×ボタンと背景タップ）
  const moveTo = (dy: number, animate: boolean) => {
    const el = ref.current;
    if (!el) return;
    el.style.transition = animate ? 'transform 0.2s ease-out' : 'none';
    el.style.transform = dy > 0 ? `translateY(${dy}px)` : '';
  };
  const kind = drawer ? 'modal-drawer' : variant === 'center' ? 'modal-center' : 'modal-sheet';

  return (
    <dialog
      ref={ref}
      tabIndex={-1}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose?.();
      }}
      // 背景（::backdrop と枠の外）をタップして閉じる
      onClick={(e) => {
        const el = ref.current;
        if (!onClose || !el || e.target !== el) return;
        const r = el.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) onClose();
      }}
      // Escの連打はonCancelを無視して閉じるので、閉じられない画面は開き直す
      onClose={() => {
        if (!ref.current?.isConnected) return;
        if (onClose) onClose();
        else ref.current.showModal();
      }}
      className={`rpg-panel modal ${kind} backdrop:bg-black/70`}
    >
      <div className="modal-head sticky top-0 z-10 -mx-4 mb-3 border-b border-line bg-surface px-4">
        {onClose && (
          <div
            aria-hidden
            className="modal-handle"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = { startY: e.clientY, dy: 0 };
            }}
            onPointerMove={(e) => {
              if (!drag.current) return;
              drag.current.dy = e.clientY - drag.current.startY;
              moveTo(drag.current.dy, false);
            }}
            onPointerUp={() => {
              const dy = drag.current?.dy ?? 0;
              drag.current = null;
              if (dy > SWIPE_CLOSE_PX) onClose();
              else moveTo(0, true);
            }}
            onPointerCancel={() => {
              drag.current = null;
              moveTo(0, true);
            }}
          />
        )}
        <div className="flex items-center justify-between gap-2 pt-4 pb-2">
          <h2 className="min-w-0 text-xl font-bold">{title}</h2>
          {onClose && (
            <button
              type="button"
              aria-label="×"
              onClick={onClose}
              className="modal-close inline-flex size-11 shrink-0 items-center justify-center rounded border border-line-strong text-2xl leading-none"
            >
              ×
            </button>
          )}
        </div>
      </div>
      {children}
    </dialog>
  );
}

const percent = (value: number, max: number) => (max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0);

export function Bar({
  value,
  max,
  label,
  color,
  ready,
}: {
  value: number;
  max: number;
  label: string;
  color: string;
  ready?: boolean; // 満タン。枠線の強調でも伝える
}) {
  const pct = percent(value, max);
  return (
    <div role="meter" aria-label={label} aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={Math.round(max)}>
      <div className={`h-4 overflow-hidden rounded border-2 border-line-strong bg-surface-raised ${ready ? 'gauge-ready' : ''}`}>
        <div className={`h-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

// 本体バーの背後に、0.3秒遅れて縮む残像（Ghost）を敷く。HP25%以下は赤枠のパルス＋⚠印
export function HpBar({ value, max, label, color }: { value: number; max: number; label: string; color: string }) {
  const pct = percent(value, max);
  const low = value > 0 && pct <= 25;
  const text = `${formatNumber(Math.ceil(value))}/${formatNumber(max)}`;
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={Math.round(max)}
      aria-valuetext={text}
      className={`hp-bar ${low ? 'hp-danger' : ''}`}
    >
      <div className="hp-ghost" style={{ width: `${pct}%` }} />
      <div className={`hp-fill ${color}`} style={{ width: `${pct}%` }} />
      <span className="hp-text tabular-nums">
        {low && <span aria-hidden>⚠</span>}
        {text}
      </span>
    </div>
  );
}

export function StageSelect({
  label,
  value,
  max,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  onChange: (stage: number) => void;
}) {
  return (
    <label className="flex items-center gap-2">
      <span className="shrink-0">{label}</span>
      <select value={value} onChange={(e) => onChange(Number(e.target.value))} className={`${FIELD} tabular-nums`}>
        {Array.from({ length: max }, (_, i) => (
          <option key={i + 1} value={i + 1}>
            {i + 1}
          </option>
        ))}
      </select>
    </label>
  );
}
