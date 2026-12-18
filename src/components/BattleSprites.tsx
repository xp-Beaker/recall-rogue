import { Pause, Play } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { playSound } from '../engine/audio';
import { formatNumber } from '../engine/scaling';
import type { BattleFx } from '../types/battle';
import { Button, HpBar } from './ui';

// ピクセルスプライト（Kenney等のCC0素材）。横長ストリップを CSS の steps() で動かす。
// 1ドットの大きさは index.css の .sprite（--spx）がスマホ・PC別に決める
interface SpriteSpec {
  src: string;
  fw: number; // 1フレームの幅（px）
  fh: number;
  n: number; // フレーム数
  mult?: number; // 表示倍率の補正（ボスを雑魚より大きくする）
}

function Sprite({
  spec,
  flip,
  once,
  className = '',
}: {
  spec: SpriteSpec;
  flip?: boolean;
  once?: boolean;
  className?: string;
}) {
  const anim = spec.n > 1 ? (once ? 'sprite-once' : 'sprite-anim') : '';
  return (
    <span
      aria-hidden
      className={`sprite ${anim} ${flip ? 'sprite-flip' : ''} ${className}`}
      style={
        {
          '--fw': spec.fw,
          '--fh': spec.fh,
          '--n': spec.n,
          '--mult': spec.mult ?? 1,
          backgroundImage: `url(${spec.src})`,
        } as CSSProperties
      }
    />
  );
}

const BASE = import.meta.env.BASE_URL;
const HEROES: Record<string, SpriteSpec> = {
  scholar: { src: `${BASE}assets/sprites/hero-scholar.png`, fw: 16, fh: 28, n: 4 },
  knight: { src: `${BASE}assets/sprites/hero-knight.png`, fw: 16, fh: 28, n: 4 },
  alchemist: { src: `${BASE}assets/sprites/hero-alchemist.png`, fw: 16, fh: 23, n: 4 },
};

export function HeroSprite({ classId }: { classId: string }) {
  return (
    <div className="mx-auto w-fit">
      <Sprite spec={HEROES[classId] ?? HEROES.scholar!} />
    </div>
  );
}

// ボス10種の1フレームの大きさ（ストリップは4フレーム横並び）。大きい個体ほど倍率を下げ、背丈をそろえる
const BOSS_FRAMES = [
  [16, 16],
  [32, 36],
  [16, 23],
  [16, 16],
  [16, 23],
  [16, 23],
  [32, 36],
  [16, 23],
  [16, 16],
  [32, 36],
] as const;
const BOSS_MULT = { 16: 1.5, 23: 1.25, 36: 0.75 } as const;

const SLIME: SpriteSpec = { src: `${BASE}assets/sprites/enemy-slime.png`, fw: 16, fh: 16, n: 4 };
const BAT: SpriteSpec = { src: `${BASE}assets/sprites/enemy-bat.png`, fw: 16, fh: 16, n: 1 };
const GATE: SpriteSpec = { src: `${BASE}assets/sprites/enemy-gate.png`, fw: 32, fh: 32, n: 1 };
// 門番の色味。青銅・白銀・黄金（名前は data/enemies.ts の (stage - 1) % 3 と同じ並び）
const GATE_FILTERS = ['none', 'grayscale(1) brightness(1.35)', 'sepia(1) saturate(3.2) hue-rotate(-8deg) brightness(1.15)'];

export type EnemyShape = 'slime' | 'bat' | 'boss' | 'gate';

export function EnemySprite({ shape, stage }: { shape: EnemyShape; stage: number }) {
  // 敵はヒーローと向かい合うよう左向きにする（スプライトは右向きで描かれている）
  if (shape === 'slime') return <div className="mx-auto w-fit"><Sprite spec={SLIME} flip /></div>;
  if (shape === 'bat') return <div className="sprite-bob mx-auto w-fit"><Sprite spec={BAT} flip /></div>;
  if (shape === 'gate') {
    return (
      <div className="mx-auto w-fit" style={{ filter: GATE_FILTERS[(stage - 1) % 3] }}>
        <Sprite spec={GATE} />
      </div>
    );
  }
  const index = (stage - 1) % BOSS_FRAMES.length;
  const [fw, fh] = BOSS_FRAMES[index]!;
  return (
    <div className="mx-auto w-fit">
      <Sprite spec={{ src: `${BASE}assets/sprites/boss-${index}.png`, fw, fh, n: 4, mult: BOSS_MULT[fh as 16 | 23 | 36] }} flip />
    </div>
  );
}

const CHEST: SpriteSpec = { src: `${BASE}assets/sprites/chest.png`, fw: 16, fh: 16, n: 3, mult: 1.5 };

export function ChestSprite() {
  return (
    <div className="anim-pop mx-auto w-fit">
      <Sprite spec={CHEST} once />
    </div>
  );
}

// 未開放の宝箱。個数バッジ付きで、押すと開封画面を開く
export function ChestStack({
  count,
  label,
  onOpen,
  className = '',
}: {
  count: number;
  label: string;
  onOpen: () => void;
  className?: string;
}) {
  if (count <= 0) return null;
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={label}
      title={label}
      className={`arena-tag flex min-h-11 min-w-11 cursor-pointer flex-col items-center justify-center rounded border border-gold px-1 ${className}`}
    >
      <span aria-hidden className="chest-icon" />
      <b aria-hidden className="text-sm leading-none tabular-nums">
        ×{count}
      </b>
    </button>
  );
}

// 通貨のコイン（3フレームで回転）
export function CoinIcon() {
  return <span aria-hidden className="coin-icon" />;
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
      <p className="arena-tag max-w-full rounded px-2 font-bold">{name}</p>
      <div className="w-full max-w-56">
        <HpBar value={hp} max={maxHp} label={`${name} ${hpLabel}`} color={color} />
      </div>
      <div className="relative mt-auto w-full pt-1">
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
      {footer && <div className="arena-tag max-w-full rounded px-2">{footer}</div>}
    </div>
  );
}

// ダンジョンの背景画像。キャラの足元が石畳（下から約25%）に乗るよう、画像は下端基準で敷く。高コントラストでは非表示
function StageBackdrop() {
  return <img src={`${BASE}assets/bg/dungeon-arena.jpg`} alt="" aria-hidden width={1280} height={720} className="arena-bg" />;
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

// 戦闘画面の配置。PC（lg以上）はアリーナを左、問題を右に並べ、1画面で両方が見えるようにする
export function BattleLayout({ arena, children }: { arena: ReactNode; children: ReactNode }) {
  return (
    <div className="space-y-3 lg:grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start lg:gap-4 lg:space-y-0">
      <div className="lg:sticky lg:top-3">{arena}</div>
      <div className="space-y-3">{children}</div>
    </div>
  );
}

// アリーナ上下の帯は羊皮紙
const STRIP = 'parchment-panel relative z-10 flex flex-wrap items-center gap-2 px-3 py-1 md:px-5 md:py-2';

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
  chest,
}: {
  hero: { name: string; hp: number; maxHp: number; classId: string; footer?: ReactNode };
  enemy: { name: string; hp: number; maxHp: number; shape: EnemyShape; stage: number };
  popups: Popup[];
  anim: FxCounters;
  hpLabel: string;
  stageText: string; // 左上: ステージ番号
  center?: ReactNode; // 上端中央: ボスまでの残りなど
  pause?: ReactNode; // 右上: 一時停止
  bottom?: ReactNode; // 下端: 必殺ゲージ・残り時間など
  chest?: ReactNode; // アリーナ左: 未開放の宝箱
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
    <div ref={root} className="rpg-panel overflow-hidden">
      {/* 中央の表示が左右の幅に引っぱられないよう、3列に分ける */}
      <div className={`${STRIP} grid! grid-cols-[1fr_auto_1fr] border-b-2 border-line-strong`}>
        <p className="justify-self-start whitespace-nowrap border-2 border-line-strong bg-surface-raised px-3 font-bold tabular-nums">{stageText}</p>
        <div>{center}</div>
        <div className="justify-self-end">{pause}</div>
      </div>
      <div className="arena-stage flex min-h-36 items-stretch gap-2 px-3 pt-1.5 pb-3 md:px-4 md:pt-3 md:pb-5">
        <StageBackdrop />
        <div className="absolute bottom-9 left-1 z-20">{chest}</div>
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
      {bottom && <div className={`${STRIP} border-t-2 border-line-strong`}>{bottom}</div>}
    </div>
  );
}
