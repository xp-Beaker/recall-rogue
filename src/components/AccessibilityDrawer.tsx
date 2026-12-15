import { isSpeechSupported, speak } from '../engine/tts';
import type { Messages } from '../i18n';
import type { AccessibilitySettings, Language } from '../types/settings';
import { Button, Modal } from './ui';

const FONT_SCALES = [1, 1.15, 1.3] as const;

export function AccessibilityDrawer({
  t,
  language,
  settings,
  onChange,
  onClose,
}: {
  t: Messages;
  language: Language;
  settings: AccessibilitySettings;
  onChange: (patch: Partial<AccessibilitySettings>) => void;
  onClose: () => void;
}) {
  const toggle = (label: string, checked: boolean, change: (value: boolean) => void) => (
    <label className="flex items-center gap-2">
      <input type="checkbox" className="size-4" checked={checked} onChange={(e) => change(e.target.checked)} />
      {label}
    </label>
  );

  return (
    <Modal title={t.a11y.title} onClose={onClose} drawer>
      <div className="space-y-3 text-sm">
        {toggle(t.a11y.highContrast, settings.highContrast, (highContrast) => onChange({ highContrast }))}
        {toggle(t.a11y.reducedMotion, settings.reducedMotion, (reducedMotion) => onChange({ reducedMotion }))}
        {toggle(t.a11y.readableFont, settings.dyslexiaFont, (dyslexiaFont) => onChange({ dyslexiaFont }))}
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label={t.a11y.fontSize}>
          <span>{t.a11y.fontSize}</span>
          {FONT_SCALES.map((scale) => (
            <Button key={scale} aria-pressed={settings.fontScale === scale} onClick={() => onChange({ fontScale: scale })}>
              {Math.round(scale * 100)}%
            </Button>
          ))}
        </div>

        {isSpeechSupported() ? (
          <div className="space-y-2">
            {toggle(t.a11y.autoRead, settings.ttsEnabled, (ttsEnabled) => onChange({ ttsEnabled }))}
            <label className="block">
              {t.a11y.speechRate} {settings.ttsRate.toFixed(1)}
              <input
                type="range"
                className="block w-full"
                min={0.8}
                max={1.4}
                step={0.1}
                value={settings.ttsRate}
                onChange={(e) => onChange({ ttsRate: Number(e.target.value) })}
              />
            </label>
            <Button onClick={() => speak(t.a11y.testVoiceText, language, settings.ttsRate)}>{t.a11y.testVoice}</Button>
          </div>
        ) : (
          <p className="text-slate-400">{t.a11y.speechUnsupported}</p>
        )}

        {toggle(t.a11y.sound, !settings.muted, (on) => onChange({ muted: !on }))}

        <div className="flex flex-wrap items-center gap-1" role="group" aria-label={t.timerSpeed}>
          <span>Deep Siege {t.timerSpeed}</span>
          <Button aria-pressed={settings.siegeTimerSpeed === 1} onClick={() => onChange({ siegeTimerSpeed: 1 })}>
            {t.normal}
          </Button>
          <Button aria-pressed={settings.siegeTimerSpeed === 0.5} onClick={() => onChange({ siegeTimerSpeed: 0.5 })}>
            {t.zen}
          </Button>
        </div>

        <h3 className="font-semibold">{t.a11y.shortcuts}</h3>
        <ul className="list-disc pl-5">
          {t.a11y.shortcutList.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <Button onClick={onClose}>{t.close}</Button>
      </div>
    </Modal>
  );
}
