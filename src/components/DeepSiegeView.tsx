import { useEffect, useMemo, useState } from 'react';
import { playSound } from '../engine/audio';
import { isCorrectAnswer } from '../engine/answer';
import { sortByPriority } from '../engine/fsrs';
import { getHeroStats } from '../engine/heroStats';
import { UPGRADE_VALUES } from '../engine/progression';
import { shuffle } from '../engine/rng';
import {
  createSiegeBattle,
  getRemainingSeconds,
  isSiegeOver,
  PROBLEM_LOCK_MS,
  siegeReducer,
  type SiegeAction,
  type UpgradeId,
} from '../engine/siegeBattle';
import type { Messages } from '../i18n';
import type { BattleEvent } from '../types/battle';
import type { ReviewGrade, StudyCard } from '../types/card';
import type { AppStorage } from '../types/settings';
import { AiHelp } from './AiHelp';
import { Arena, useBattleFx } from './BattleSprites';
import { ChestReward } from './ChestReward';
import { useBattle, useReadAloud, useShortcuts } from './hooks';
import { Button, Modal, StageSelect } from './ui';

const GRADE_ICONS = { solved: '✓', partial: '◐', again: '↻' };
const GRADES: { key: 'solved' | 'partial' | 'again'; grade: ReviewGrade }[] = [
  { key: 'solved', grade: 'good' },
  { key: 'partial', grade: 'hard' },
  { key: 'again', grade: 'again' },
];

interface Props {
  t: Messages;
  data: AppStorage;
  deckId: string;
  autoStart: boolean;
  suspended: boolean;
  onStage: (stage: number) => void;
  onEvents: (events: BattleEvent[]) => void;
  onUpgrade: (id: UpgradeId) => void;
  onTimerSpeed: (speed: 1 | 0.5) => void;
  onForge: () => void;
  onRest: () => void;
}

interface Run {
  id: number;
  stage: number;
  seed: number;
}

export function DeepSiegeView(props: Props) {
  const { t, data, deckId, autoStart, onStage, onTimerSpeed } = props;
  const problems = data.cards.filter((c) => c.cardType === 'problem' && (deckId === 'all' || c.deckId === deckId));
  const stage = data.hero.selectedSiegeStage;
  const speed = data.accessibility.siegeTimerSpeed;
  const newRun = (s: number): Run => ({ id: Date.now(), stage: s, seed: Math.floor(Math.random() * 2 ** 31) });
  const [run, setRun] = useState<Run | null>(() => (autoStart && problems.length > 0 ? newRun(stage) : null));
  const start = (next: number) => {
    onStage(next);
    setRun(newRun(next));
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-3">
        <StageSelect label={t.stage} value={stage} max={data.hero.maxUnlockedSiegeStage} onChange={start} />
        <div className="flex items-center gap-1" role="group" aria-label={t.timerSpeed}>
          <span className="text-sm">{t.timerSpeed}</span>
          <Button aria-pressed={speed === 1} onClick={() => onTimerSpeed(1)}>
            {t.normal}
          </Button>
          <Button aria-pressed={speed === 0.5} onClick={() => onTimerSpeed(0.5)}>
            {t.zen}
          </Button>
        </div>
        {!run && (
          <Button primary disabled={problems.length === 0} onClick={() => start(stage)}>
            {t.start}
          </Button>
        )}
      </div>
      {problems.length === 0 && <p className="text-amber-300">{t.noProblems}</p>}
      {run && <SiegeBattle key={run.id} {...props} run={run} cards={problems} onStart={start} />}
    </div>
  );
}

function SiegeBattle({
  t,
  data,
  run,
  cards,
  onStart,
  onEvents,
  onUpgrade,
  onForge,
  onRest,
  suspended,
}: Props & { run: Run; cards: StudyCard[]; onStart: (stage: number) => void }) {
  const { popups, anim, push } = useBattleFx();
  const speed = data.accessibility.siegeTimerSpeed;
  const [state, dispatch] = useBattle(
    () =>
      createSiegeBattle({
        stage: run.stage,
        stats: getHeroStats(data.hero),
        problems: sortByPriority(cards, new Date()),
        timerSpeed: speed,
        seed: run.seed,
      }),
    siegeReducer,
    (next) => {
      push(next.fx);
      if (next.events.some((e) => e.type === 'chest')) playSound('chest');
      if (next.events.length > 0) onEvents(next.events);
    },
    (dt): SiegeAction => ({ type: 'tick', dt }),
    { type: 'togglePause' },
    suspended,
  );
  const [wrong, setWrong] = useState('');
  useEffect(() => dispatch({ type: 'setTimerSpeed', speed }), [dispatch, speed]);

  const [hintTurn, setHintTurn] = useState(-1);
  const [input, setInput] = useState({ turn: -1, text: '' });
  const [missed, setMissed] = useState<string | null>(null);
  const [picked, setPicked] = useState<UpgradeId | null>(null);

  const card = data.cards.find((c) => c.id === state.queue[0]);
  const missedCard = data.cards.find((c) => c.id === missed);
  const choices = useMemo(
    () => (card?.choices ? shuffle(card.choices, run.seed + state.turn) : []),
    [card?.choices, run.seed, state.turn],
  );
  const locked = state.lockMs > 0;
  const over = isSiegeOver(state.phase);
  const typed = input.turn === state.turn ? input.text : '';

  const judge = (given: string, correct: boolean) => {
    if (locked || !card) return;
    setWrong(given);
    setMissed(correct ? null : card.id);
    dispatch({ type: 'judge', correct });
  };

  const visible = card && !state.paused && !over ? card : undefined;
  const read = useReadAloud({
    question: visible ? [visible.prompt, ...(visible.answerMode === 'multiple-choice' ? choices : [])].join('. ') : '',
    answer: visible && state.revealed ? [visible.answer, visible.explanation].filter(Boolean).join('. ') : '',
    turn: state.turn,
    settings: data.accessibility,
    language: data.language,
  });

  useShortcuts((key) => {
    if (over) return false;
    if (key === 'p') dispatch({ type: 'togglePause' });
    else if (state.paused || !card) return false;
    else if (key === ' ') dispatch({ type: 'reveal' });
    else if (key === 'h') setHintTurn(state.turn);
    else if (key === 'r') read();
    else if (['1', '2', '3', '4'].includes(key)) {
      const index = Number(key) - 1;
      if (card.answerMode === 'self-grade') {
        const option = GRADES[index];
        if (option) dispatch({ type: 'grade', grade: option.grade });
      } else if (card.answerMode === 'multiple-choice' && choices[index] !== undefined) {
        judge(choices[index], choices[index] === card.answer);
      }
    } else return false;
    return true;
  });

  const title = {
    victory: t.victory,
    lastStandKill: t.lastStandKill,
    defeat: t.defeat,
    solving: '',
    lastStand: '',
  }[state.phase];
  const needsUpgrade = state.phase === 'victory' && picked === null;

  return (
    <>
      <Arena
        popups={popups}
        anim={anim}
        hpLabel={t.hp}
        hero={{
          name: t.heroName,
          hp: state.hp,
          maxHp: state.stats.maxHp,
          classId: data.hero.activeClassId,
          footer: (
            <p>
              {t.secondsLeft} {Math.ceil(getRemainingSeconds(state))}
              {state.shield > 0 && <span className="text-sky-300"> ◆ {Math.ceil(state.shield)}</span>}
            </p>
          ),
        }}
        enemy={{
          name: state.boss.name[data.language],
          hp: state.bossHp,
          maxHp: state.boss.hp,
          shape: 'gate',
          stage: state.stage,
        }}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span>
          {t.problem} {state.turn + 1} ・ {t.solved} {state.solved}
        </span>
        <Button aria-pressed={state.paused} onClick={() => dispatch({ type: 'togglePause' })}>
          {state.paused ? t.resume : t.pause} [P]
        </Button>
      </div>

      {state.phase === 'lastStand' && (
        <div className="anim-pop rounded border-2 border-red-500 bg-red-950 p-3 text-center" role="alert">
          <p className="text-2xl font-black">⚔ {t.lastStandTitle}</p>
          <p className="text-sm">{t.lastStandBody}</p>
        </div>
      )}

      {missedCard && (!state.paused || missedCard.id !== card?.id) && !over && (
        <div className="space-y-1 rounded border border-amber-700 p-2 text-sm">
          <p role="status">
            ↻ {t.reviewAgain}
            {t.sep}
            {missedCard.prompt}
            <br />
            {t.showHint}
            {t.sep}
            {missedCard.hint ?? t.noHint}
          </p>
          <AiHelp
            key={`${state.turn}-${data.language}`}
            t={t}
            kind="explain"
            card={missedCard}
            wrong={wrong}
            language={data.language}
            apiKey={data.apiKey}
          />
        </div>
      )}

      {state.paused && <p className="rounded-lg border border-slate-700 p-6 text-center">{t.paused}</p>}
      {
        // 一時停止中はメモを保つため、消さずに隠す
        card && !over && (
          <section
            key={state.turn}
            hidden={state.paused}
            className="anim-fade space-y-2 rounded-lg border border-slate-600 p-3"
            style={{ animationDuration: `${PROBLEM_LOCK_MS / 3}ms` }}
          >
            <p className="text-lg font-semibold whitespace-pre-wrap">{card.prompt}</p>
            {hintTurn === state.turn && <p className="text-sm text-amber-300">{card.hint ?? t.noHint}</p>}

            <details>
              <summary className="cursor-pointer text-sm">{t.scratchpad}</summary>
              <textarea
                aria-label={t.scratchpad}
                rows={5}
                className="mt-1 w-full rounded border border-slate-600 bg-slate-900 p-2 font-mono text-sm"
              />
            </details>

            {card.answerMode === 'self-grade' &&
              (state.revealed ? (
                <>
                  <p>
                    {t.answerLabel}
                    {t.sep}
                    {card.answer}
                  </p>
                  {card.explanation && (
                    <p className="text-sm text-slate-300">
                      {t.explanation}
                      {t.sep}
                      {card.explanation}
                    </p>
                  )}
                  <div className="grid gap-2 sm:grid-cols-3">
                    {GRADES.map(({ key, grade }, i) => (
                      <Button key={key} disabled={locked} onClick={() => dispatch({ type: 'grade', grade })}>
                        [{i + 1}] {GRADE_ICONS[key]} {t.siegeGrades[key]}
                      </Button>
                    ))}
                  </div>
                  <p className="text-xs text-slate-400">{t.selfGradeNote}</p>
                </>
              ) : (
                <Button primary disabled={locked} onClick={() => dispatch({ type: 'reveal' })}>
                  {t.showAnswer} [Space]
                </Button>
              ))}

            {card.answerMode === 'multiple-choice' && (
              <div className="grid gap-2 sm:grid-cols-2">
                {choices.map((choice, i) => (
                  <Button key={choice} disabled={locked} onClick={() => judge(choice, choice === card.answer)}>
                    [{i + 1}] {choice}
                  </Button>
                ))}
              </div>
            )}

            {card.answerMode === 'short-answer' && (
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (typed.trim()) judge(typed, isCorrectAnswer(typed, card.answer));
                }}
              >
                <input
                  aria-label={t.yourAnswer}
                  value={typed}
                  onChange={(e) => setInput({ turn: state.turn, text: e.target.value })}
                  className="min-w-0 flex-1 rounded border border-slate-600 bg-slate-900 px-2"
                />
                <button type="submit" disabled={locked} className="rounded border border-indigo-400 bg-indigo-600 px-3 py-1.5">
                  {t.submit}
                </button>
              </form>
            )}

            <div className="flex flex-wrap items-start gap-2">
              <Button onClick={() => setHintTurn(state.turn)}>{t.showHint} [H]</Button>
              <Button onClick={read}>{t.readAloud} [R]</Button>
              <AiHelp
                key={`${state.turn}-${data.language}`}
                t={t}
                kind="hint"
                card={card}
                language={data.language}
                apiKey={data.apiKey}
              />
            </div>
          </section>
        )
      }
      <p className="text-xs text-slate-400">{t.shortcutsSiege}</p>

      {over && (
        <Modal title={title}>
          {state.phase === 'lastStandKill' && <p className="text-center text-sm">{t.lastStandKillBody}</p>}
          {state.phase === 'defeat' && <p className="text-center text-sm">{t.defeatBody}</p>}
          {/* 解き終えた最後の問題の解説はここで確認できる */}
          {card && (
            <div className="my-2 rounded border border-slate-700 p-2 text-sm">
              <p>{card.prompt}</p>
              <p>
                {t.answerLabel}
                {t.sep}
                {card.answer}
              </p>
              {card.explanation && <p className="text-slate-400">{card.explanation}</p>}
              {state.phase === 'defeat' && (
                <AiHelp
                  t={t}
                  kind="explain"
                  card={card}
                  wrong={card.answerMode === 'self-grade' ? '' : wrong}
                  language={data.language}
                  apiKey={data.apiKey}
                />
              )}
            </div>
          )}
          {state.phase !== 'defeat' && (
            <ChestReward
              t={t}
              language={data.language}
              drops={state.drops}
              relicLevels={data.hero.relicLevels}
              gold={state.goldEarned}
            />
          )}
          {needsUpgrade ? (
            <div className="mt-4 space-y-2">
              <p className="text-center font-semibold">{t.chooseUpgrade}</p>
              <div className="grid gap-2 sm:grid-cols-3">
                {state.upgradeOptions.map((id) => {
                  const value = UPGRADE_VALUES[id];
                  return (
                    <Button
                      key={id}
                      onClick={() => {
                        setPicked(id);
                        onUpgrade(id);
                        playSound('levelUp');
                      }}
                    >
                      {t.upgrades[id]} +{value < 1 ? `${Math.round(value * 100)}%` : value}
                    </Button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {state.phase === 'victory' && (
                <Button primary onClick={() => onStart(state.stage + 1)}>
                  {t.nextStage}
                </Button>
              )}
              <Button onClick={() => onStart(state.stage)}>
                {state.phase === 'victory' ? t.repeatStage : t.retry}
              </Button>
              <Button onClick={onForge}>{t.openForge}</Button>
              <Button onClick={onRest}>{t.rest}</Button>
            </div>
          )}
        </Modal>
      )}
    </>
  );
}
