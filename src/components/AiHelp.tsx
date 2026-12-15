import { useState } from 'react';
import type { Messages } from '../i18n';
import {
  demoExplanation,
  demoHint,
  fetchExplanation,
  fetchHint,
  GeminiError,
  type GeminiErrorCode,
} from '../services/gemini';
import type { StudyCard } from '../types/card';
import type { Language } from '../types/settings';
import { Button } from './ui';

type Status = { loading: boolean; text?: string; error?: GeminiErrorCode };

// 戦闘中のAIヒントと誤答解説。キーが無ければデモの応答を返す
export function AiHelp({
  t,
  kind,
  card,
  wrong = '',
  language,
  apiKey,
}: {
  t: Messages;
  kind: 'hint' | 'explain';
  card: StudyCard;
  wrong?: string;
  language: Language;
  apiKey?: string;
}) {
  const [status, setStatus] = useState<Status>({ loading: false });

  const ask = async () => {
    setStatus({ loading: true });
    try {
      let text: string;
      if (apiKey) {
        const options = { apiKey, language };
        text = kind === 'hint' ? await fetchHint(card, options) : await fetchExplanation(card, wrong, options);
      } else {
        text = kind === 'hint' ? await demoHint(card, language) : await demoExplanation(card, language);
      }
      setStatus({ loading: false, text });
    } catch (error) {
      console.warn('AI request failed', error);
      setStatus({ loading: false, error: error instanceof GeminiError ? error.code : 'network' });
    }
  };

  return (
    <div className="space-y-1">
      {!status.text && (
        <Button disabled={status.loading} onClick={ask}>
          {status.loading ? t.ai.loading : kind === 'hint' ? t.ai.hint : t.ai.explain}
          {!apiKey && <span className="ml-1 rounded border px-1 text-xs">{t.ai.demoBadge}</span>}
        </Button>
      )}
      <div aria-live="polite">
        {status.text && (
          <p className="rounded border border-fuchsia-600 p-2 text-sm whitespace-pre-wrap">
            ✦ {!apiKey && `[${t.ai.demoBadge}] `}
            {status.text}
          </p>
        )}
        {status.error && <p className="text-sm text-red-400">⚠ {t.ai.errors[status.error]}</p>}
      </div>
    </div>
  );
}
