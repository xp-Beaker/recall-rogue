import { Pause, Play } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { playSound } from '../engine/audio';
import { formatNumber } from '../engine/scaling';
import type { BattleFx } from '../types/battle';
import { Button, HpBar } from './ui';

// スマホ（375×667）のファーストビューにアリーナと最初のCTAを収めるため、狭い画面のスプライトは小さくする
const svg = 'mx-auto block h-14 w-14 sm:h-24 sm:w-24 [@media(min-width:48rem)_and_(min-height:800px)]:h-32 [@media(min-width:48rem)_and_(min-height:800px)]:w-32';

export function HeroSprite({ classId }: { classId: string }) {
  const color = classId === 'knight' ? '#a8a29e' : classId === 'alchemist' ? '#5f9e6e' : '#3f8f98';
  return (
    <svg viewBox="0 0 100 100" className={svg} aria-hidden>
      <path d="M30 88 L38 48 H62 L70 88 Z" fill={color} />
      <circle cx="50" cy="34" r="16" fill="#fcd9b6" />
      <path d="M32 30 Q50 2 68 30 Z" fill={color} />
      <circle cx="45" cy="36" r="2.5" fill="#121110" />
      <circle cx="56" cy="36" r="2.5" fill="#121110" />
      <path d="M72 70 L92 30" stroke="#e7e5e4" strokeWidth="5" strokeLinecap="round" />
      <path d="M68 62 L82 70" stroke="#f59e0b" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

export type EnemyShape = 'slime' | 'bat' | 'boss' | 'gate';
// 紫・青紫（230～310度）は使わない
const HUES = [20, 200, 130, 340, 50, 170, 0, 90, 215, 70];

export function EnemySprite({ shape, stage }: { shape: EnemyShape; stage: number }) {
  const hue = HUES[(stage - 1) % HUES.length]!;
  const fill = `hsl(${shape === 'slime' ? (hue + 190) % 360 : hue} 65% 52%)`;
  return (
    <svg viewBox="0 0 100 100" className={svg} aria-hidden>
      {shape === 'slime' && <path d="M15 85 Q15 40 50 35 Q85 40 85 85 Z" fill={fill} />}
      {shape === 'bat' && <path d="M50 45 Q30 15 5 35 L20 45 L12 60 L35 55 Q50 85 65 55 L88 60 L80 45 L95 35 Q70 15 50 45 Z" fill={fill} />}
      {shape === 'boss' && (
        <>
          <path d="M10 90 Q5 30 50 28 Q95 30 90 90 Z" fill={fill} />
          <path d="M28 30 L30 8 L42 20 L50 4 L58 20 L70 8 L72 30 Z" fill="#facc15" />
        </>
      )}
      {shape === 'gate' && (
        <>
          <path d="M18 92 V35 Q50 2 82 35 V92 Z" fill={['#b45309', '#a8a29e', '#d9a21b'][(stage - 1) % 3]} />
          <path d="M50 20 V92" stroke="#121110" strokeWidth="3" />
        </>
      )}
      <circle cx="40" cy="58" r="6" fill="#fff" />
      <circle cx="62" cy="58" r="6" fill="#fff" />
      <circle cx="41" cy="59" r="3" fill="#121110" />
      <circle cx="61" cy="59" r="3" fill="#121110" />
    </svg>
  );
}

export function ChestSprite() {
  return (
    <svg viewBox="0 0 100 80" className="anim-pop mx-auto h-20 w-24" aria-hidden>
      <path d="M10 35 Q50 0 90 35 Z" fill="#b45309" />
      <rect x="10" y="35" width="80" height="40" rx="4" fill="#92400e" />
      <rect x="10" y="35" width="80" height="7" fill="#f2c14e" />
      <rect x="42" y="34" width="16" height="20" rx="3" fill="#f2c14e" />
    </svg>
  );
}

// ダメージ数値の種類。通常（白）／クリティカル（金＋CRIT!）／必殺・雷撃（鮮烈色＋閃光）／回復（緑）／シールド／被弾
type PopupKind = 'normal' | 'crit' | 'special' | 'heal' | 'shield' | 'hurt';

interface Popup {
  id: number;
  side: 'hero' | 'enemy';
  text: string;
  kind: PopupKind;
  big: boolean;
  label?: string;
  flash?: boolean;
}

interface FxCounters {
  hero: number; // 勇者の踏み込み
  enemy: number; // 敵の踏み込み
  heroHit: number; // 勇者の被弾
  enemyHit: number; // 敵の被弾
}

// fxを効果音とダメージ数値に変換する
export function useBattleFx() {
  const [popups, setPopups] = useState<Popup[]>([]);
  const [anim, setAnim] = useState<FxCounters>({ hero: 0, enemy: 0, heroHit: 0, enemyHit: 0 });
  const nextId = useRef(0);
  const timers = useRef(new Set<number>());
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  const push = useCallback((list: readonly BattleFx[]) => {
    for (const fx of list) {
      if (!('amount' in fx)) {
        if (fx.kind === 'enterLastStand') playSound('lastStand');
        continue;
      }
      let popup: Omit<Popup, 'id'>;
      if (fx.kind === 'enemyAttack') {
        popup = { side: 'hero', text: `-${formatNumber(fx.amount)}`, kind: 'hurt', big: false };
        setAnim((a) => ({ ...a, enemy: a.enemy + 1, heroHit: a.heroHit + 1 }));
      } else if (!('crit' in fx)) {
        const shield = fx.kind === 'shield';
        popup = {
          side: 'hero',
          text: `${shield ? '◆' : '+'}${formatNumber(fx.amount)}`,
          kind: shield ? 'shield' : 'heal',
          big: fx.kind === 'revive',
        };
      } else {
        const special = fx.kind === 'burst' || fx.kind === 'lightning' || fx.kind === 'lastStand';
        popup = {
          side: 'enemy',
          text: formatNumber(fx.amount),
          kind: fx.crit ? 'crit' : special ? 'special' : 'normal',
          big: fx.kind !== 'heroAttack',
          label: fx.crit ? 'CRIT!' : undefined,
          flash: special,
        };
        setAnim((a) => ({ ...a, hero: a.hero + 1, enemyHit: a.enemyHit + 1 }));
        if (fx.kind === 'burst' || fx.kind === 'lightning') playSound('burst');
        else if (fx.kind === 'lastStand') playSound('lastStand');
        else playSound(fx.crit ? 'critical' : 'attack');
      }
      const id = (nextId.current += 1);
      setPopups((p) => [...p, { ...popup, id }]);
      const timer = window.setTimeout(() => {
        timers.current.delete(timer);
        setPopups((p) => p.filter((x) => x.id !== id));
      }, 900);
      timers.current.add(timer);
    }
  }, []);

  return { popups, anim, push };
}

interface FighterProps {
  name: string;
  hp: number;
  maxHp: number;
  hpLabel: string;
  color: string;
  popups: Popup[];
  lunge: number;
  hit: number;
  lungeClass: string;
  knockClass: string;
  children: ReactNode;
  footer?: ReactNode;
}

function Fighter({ name, hp, maxHp, hpLabel, color, popups, lunge, hit, lungeClass, knockClass, children, footer }: FighterProps) {
  return (
    <div className="relative z-10 flex min-w-0 flex-1 flex-col items-center gap-1 text-center tabular-nums">
      <p className="max-w-full rounded bg-surface/85 px-2 font-bold">{name}</p>
      <div className="w-full max-w-56">
        <HpBar value={hp} max={maxHp} label={`${name} ${hpLabel}`} color={color} />
      </div>
      <div className="relative w-full pt-1">
        {/* 接地影。踏み込みやノックバックでは動かさない */}
        <div aria-hidden className="absolute inset-x-[18%] bottom-0.5 h-3 rounded-[50%] bg-black/45 blur-[2px]" />
        <div key={`lunge-${lunge}`} className={lunge > 0 ? lungeClass : ''}>
          <div key={`hit-${hit}`} className={`relative ${hit > 0 ? knockClass : ''}`}>
            {children}
            {hit > 0 && <span className="hit-flash" aria-hidden />}
          </div>
        </div>
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10" aria-hidden>
          {popups.map((p) => (
            <span
              key={p.id}
              className={`dmg dmg-${p.kind} ${p.big ? 'dmg-big' : ''}`}
              style={{ left: `${25 + ((p.id * 17) % 40)}%` }}
            >
              {p.flash && <span className="dmg-flash" />}
              {p.label && <span className="dmg-label">{p.label}</span>}
              {p.text}
            </span>
          ))}
        </div>
      </div>
      {footer && <div className="max-w-full rounded bg-surface/85 px-2">{footer}</div>}
    </div>
  );
}

// 書庫の背景。壁のアーチと本棚、石畳、松明の灯り。高コントラストでは装飾（.stage-deco）を隠し、地面ラインだけ残す
function StageBackdrop() {
  const arches = [20, 115, 210];
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <div className="absolute inset-0 bg-gradient-to-b from-bg to-surface" />
      <svg viewBox="0 0 300 100" preserveAspectRatio="none" className="stage-deco absolute inset-x-0 top-0 h-[58%] w-full">
        {arches.map((x) => (
          <g key={x} fill="var(--bg)" fillOpacity="0.55" stroke="var(--line-strong)" strokeWidth="2" vectorEffect="non-scaling-stroke">
            <path d={`M${x} 100 V42 Q${x} 8 ${x + 35} 8 Q${x + 70} 8 ${x + 70} 42 V100`} vectorEffect="non-scaling-stroke" />
            <path d={`M${x + 8} 58 H${x + 62} M${x + 8} 80 H${x + 62}`} fill="none" stroke="var(--line)" vectorEffect="non-scaling-stroke" />
          </g>
        ))}
      </svg>
      {/* 地面 */}
      <div className="absolute inset-x-0 bottom-0 h-[42%] border-t-2 border-line-strong bg-gradient-to-b from-surface-raised to-surface" />
      <svg viewBox="0 0 300 60" preserveAspectRatio="none" className="stage-deco absolute inset-x-0 bottom-0 h-[42%] w-full">
        <g stroke="var(--line)" strokeWidth="1" fill="none" opacity="0.8">
          {[-150, -90, -30, 30, 90, 150, 210, 270, 330, 390, 450].map((x) => (
            <path key={x} d={`M150 0 L${x} 60`} vectorEffect="non-scaling-stroke" />
          ))}
          {[14, 30, 48].map((y) => (
            <path key={y} d={`M0 ${y} H300`} vectorEffect="non-scaling-stroke" />
          ))}
        </g>
      </svg>
      {/* 松明 */}
      {['left-[34%]', 'left-[66%]'].map((pos) => (
        <div key={pos} className={`stage-deco absolute top-[10%] ${pos}`}>
          <div className="torch-glow -top-10 -left-14" />
          <svg viewBox="0 0 16 32" className="relative h-8 w-4 -translate-x-1/2">
            <path d="M8 2 Q15 12 12 18 Q8 22 4 18 Q1 12 8 2 Z" fill="var(--accent)" />
            <path d="M8 9 Q11 14 9.5 17 Q8 19 6.5 17 Q5 14 8 9 Z" fill="var(--gold)" />
            <path d="M3 21 H13 L11 31 H5 Z" fill="var(--line-strong)" />
          </svg>
        </div>
      ))}
    </div>
  );
}

function motionReduced(el: Element | null) {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches || !!el?.closest('.reduce-motion');
}

export function PauseButton({ paused, label, onToggle }: { paused: boolean; label: string; onToggle: () => void }) {
  const Icon = paused ? Play : Pause;
  return (
    <Button aria-pressed={paused} aria-label={label} title={`${label} [P]`} onClick={onToggle} className="min-w-11 px-2">
      <Icon aria-hidden className="size-5" />
    </Button>
  );
}

const STRIP = 'relative z-10 flex flex-wrap items-center gap-2 bg-surface/90 px-3 py-1 md:px-5 md:py-2';

export function Arena({
  hero,
  enemy,
  popups,
  anim,
  hpLabel,
  stageText,
  center,
  pause,
  bottom,
}: {
  hero: { name: string; hp: number; maxHp: number; classId: string; footer?: ReactNode };
  enemy: { name: string; hp: number; maxHp: number; shape: EnemyShape; stage: number };
  popups: Popup[];
  anim: FxCounters;
  hpLabel: string;
  stageText: string; // 左上: ステージ番号
  center?: ReactNode; // 上端中央: ウェーブ進行など
  pause?: ReactNode; // 右上: 一時停止
  bottom?: ReactNode; // 下端: 必殺ゲージ・残り時間など
}) {
  const root = useRef<HTMLDivElement>(null);
  // プレイヤー被弾: アリーナを0.25秒だけ揺らす（動きを減らす設定では何もしない）
  useEffect(() => {
    const el = root.current;
    if (anim.heroHit === 0 || !el || typeof el.animate !== 'function' || motionReduced(el)) return;
    el.animate(
      [
        { transform: 'translateX(0)' },
        { transform: 'translateX(-5px)' },
        { transform: 'translateX(4px)' },
        { transform: 'translateX(-3px)' },
        { transform: 'translateX(2px)' },
        { transform: 'translateX(0)' },
      ],
      { duration: 250, easing: 'ease-out' },
    );
  }, [anim.heroHit]);

  return (
    <div ref={root} className="rpg-panel overflow-hidden rounded-lg">
      <div className={`${STRIP} justify-between border-b-2 border-line`}>
        <p className="rounded border-2 border-line-strong bg-surface-raised px-3 font-bold tabular-nums">{stageText}</p>
        {center}
        {pause}
      </div>
      <div className="relative flex items-end gap-2 px-3 pt-2 pb-2 md:px-4 md:pt-3 md:pb-4">
        <StageBackdrop />
        <Fighter
          {...hero}
          hpLabel={hpLabel}
          color="bg-ok"
          popups={popups.filter((p) => p.side === 'hero')}
          lunge={anim.hero}
          hit={anim.heroHit}
          lungeClass="anim-lunge-right"
          knockClass="anim-knock-left"
        >
          <HeroSprite classId={hero.classId} />
        </Fighter>
        <Fighter
          {...enemy}
          hpLabel={hpLabel}
          color="bg-danger"
          popups={popups.filter((p) => p.side === 'enemy')}
          lunge={anim.enemy}
          hit={anim.enemyHit}
          lungeClass="anim-lunge-left"
          knockClass="anim-knock-right"
        >
          <EnemySprite shape={enemy.shape} stage={enemy.stage} />
        </Fighter>
        {anim.heroHit > 0 && <div key={anim.heroHit} className="edge-flash pointer-events-none absolute inset-0 z-20" aria-hidden />}
      </div>
      {bottom && <div className={`${STRIP} border-t-2 border-line`}>{bottom}</div>}
    </div>
  );
}
