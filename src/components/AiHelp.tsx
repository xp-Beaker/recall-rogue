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
    <div className="col-span-2 space-y-1 sm:col-auto">
      {!status.text && (
        <Button className="w-full sm:w-auto" disabled={status.loading} onClick={ask}>
          {status.loading ? t.ai.loading : kind === 'hint' ? t.ai.hint : t.ai.explain}
          {!apiKey && <span className="rounded border px-2 text-sm">{t.ai.demoBadge}</span>}
        </Button>
      )}
      <div aria-live="polite">
        {status.text && (
          <p className="rounded border border-shard p-3 whitespace-pre-wrap">
            ✦ {!apiKey && (language === 'ja' ? `［${t.ai.demoBadge}］` : `[${t.ai.demoBadge}] `)}
            {status.text}
          </p>
        )}
        {status.error && <p className="text-danger">⚠ {t.ai.errors[status.error]}</p>}
      </div>
    </div>
  );
}
