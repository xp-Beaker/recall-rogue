import type { DeckTarget } from '../engine/deck';
import type { Messages } from '../i18n';
import type { Deck } from '../types/card';
import { FIELD } from './ui';

export const isTargetReady = (target: DeckTarget) => target.deckId !== '' || target.title.trim() !== '';

export function TargetDeckSelect({
  t,
  decks,
  target,
  onChange,
}: {
  t: Messages;
  decks: Deck[];
  target: DeckTarget;
  onChange: (target: DeckTarget) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-2">
        {t.io.target}
        <select className={FIELD} value={target.deckId} onChange={(e) => onChange({ ...target, deckId: e.target.value })}>
          <option value="">{t.io.newDeckOption}</option>
          {decks.map((d) => (
            <option key={d.id} value={d.id}>
              {d.title}
            </option>
          ))}
        </select>
      </label>
      {!target.deckId && (
        <input
          className={FIELD}
          aria-label={t.decks.newDeck}
          placeholder={t.decks.newDeck}
          enterKeyHint="done"
          value={target.title}
          onChange={(e) => onChange({ ...target, title: e.target.value })}
        />
      )}
    </div>
  );
}
