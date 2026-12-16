import { useState, type FormEvent } from 'react';
import { cleanDraft, validateDraft, type DraftError } from '../engine/deck';
import type { Messages } from '../i18n';
import type { AnswerMode, CardDraft, CardType, StudyCard } from '../types/card';
import { Button, FIELD, Modal } from './ui';

const MODES: AnswerMode[] = ['self-grade', 'multiple-choice', 'short-answer'];

export function CardEditorModal({
  t,
  card,
  onSave,
  onClose,
}: {
  t: Messages;
  card?: StudyCard; // 無ければ新規作成
  onSave: (draft: CardDraft) => void;
  onClose: () => void;
}) {
  const [cardType, setCardType] = useState<CardType>(card?.cardType ?? 'flashcard');
  const [answerMode, setAnswerMode] = useState<AnswerMode>(card?.answerMode ?? 'self-grade');
  const [tier, setTier] = useState<1 | 2 | 3>(card?.difficultyTier ?? 1);
  const [text, setText] = useState({
    prompt: card?.prompt ?? '',
    answer: card?.answer ?? '',
    hint: card?.hint ?? '',
    explanation: card?.explanation ?? '',
    tags: card?.tags.join(' ') ?? '',
  });
  const [choices, setChoices] = useState(() => Array.from({ length: 4 }, (_, i) => card?.choices?.[i] ?? ''));
  const [correct, setCorrect] = useState(() => Math.max(0, card?.choices?.indexOf(card.answer) ?? 0));
  const [error, setError] = useState<DraftError | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const draft = cleanDraft({
      cardType,
      answerMode,
      prompt: text.prompt,
      answer: answerMode === 'multiple-choice' ? choices[correct]! : text.answer,
      choices,
      hint: text.hint,
      explanation: text.explanation,
      difficultyTier: tier,
      tags: text.tags.split(/\s+/),
    });
    const problem = validateDraft(draft);
    if (problem) setError(problem);
    else onSave(draft);
  };

  const area = (key: 'prompt' | 'answer' | 'hint' | 'explanation', label: string) => (
    <label className="block">
      {label}
      <textarea
        className={`${FIELD} mt-1 w-full`}
        rows={key === 'prompt' ? 3 : 2}
        value={text[key]}
        onChange={(e) => setText({ ...text, [key]: e.target.value })}
      />
    </label>
  );

  return (
    <Modal title={card ? t.editor.editTitle : t.editor.newTitle} onClose={onClose}>
      <form className="space-y-4" onSubmit={submit}>
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          <label>
            {t.editor.cardType}{' '}
            <select className={FIELD} value={cardType} onChange={(e) => setCardType(e.target.value as CardType)}>
              <option value="flashcard">{t.decks.flashcard}</option>
              <option value="problem">{t.decks.problem}</option>
            </select>
          </label>
          <label>
            {t.editor.answerMode}{' '}
            <select className={FIELD} value={answerMode} onChange={(e) => setAnswerMode(e.target.value as AnswerMode)}>
              {MODES.map((mode) => (
                <option key={mode} value={mode}>
                  {t.editor.modes[mode]}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t.editor.tier}{' '}
            <select className={FIELD} value={tier} onChange={(e) => setTier(Number(e.target.value) as 1 | 2 | 3)}>
              {[1, 2, 3].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        </div>

        {area('prompt', t.editor.prompt)}
        {answerMode === 'multiple-choice' ? (
          <fieldset className="space-y-2">
            <legend className="mb-2">{t.editor.correctHint}</legend>
            {choices.map((choice, i) => (
              <div key={i} className="flex items-center gap-3">
                <input
                  type="radio"
                  className="size-5 shrink-0"
                  name="correct"
                  aria-label={`${t.editor.answer} ${i + 1}`}
                  checked={correct === i}
                  onChange={() => setCorrect(i)}
                />
                <input
                  className={`${FIELD} min-w-0 flex-1`}
                  enterKeyHint="next"
                  aria-label={`${t.editor.choice} ${i + 1}`}
                  value={choice}
                  onChange={(e) => setChoices(choices.map((c, j) => (j === i ? e.target.value : c)))}
                />
              </div>
            ))}
          </fieldset>
        ) : (
          area('answer', t.editor.answer)
        )}
        {area('hint', t.editor.hint)}
        {area('explanation', t.editor.explanation)}
        <label className="block">
          {t.editor.tags}
          <input
            className={`${FIELD} mt-1 w-full`}
            enterKeyHint="done"
            autoCapitalize="off"
            value={text.tags}
            onChange={(e) => setText({ ...text, tags: e.target.value })} />
        </label>

        {error && (
          <p className="text-danger" role="alert">
            ⚠ {t.editor.errors[error]}
          </p>
        )}
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <Button type="submit" primary>
            {t.editor.save}
          </Button>
          <Button onClick={onClose}>{t.editor.cancel}</Button>
        </div>
      </form>
    </Modal>
  );
}
