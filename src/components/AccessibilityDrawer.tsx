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
  onLanguage,
  onClose,
}: {
  t: Messages;
  language: Language;
  settings: AccessibilitySettings;
  onChange: (patch: Partial<AccessibilitySettings>) => void;
  onLanguage: (language: Language) => void;
  onClose: () => void;
}) {
  const toggle = (label: string, checked: boolean, change: (value: boolean) => void) => (
    <label className="flex min-h-[44px] items-center gap-3">
      <input type="checkbox" className="size-5 shrink-0" checked={checked} onChange={(e) => change(e.target.checked)} />
      {label}
    </label>
  );
  // ラベルを上、選択肢を下の均等グリッドに置く（最後の1個だけ折り返さない）
  const choices = (label: string, options: { key: string | number; text: string; pressed: boolean; pick: () => void }[]) => (
    <div className="space-y-1" role="group" aria-label={label}>
      <p>{label}</p>
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
        {options.map((o) => (
          <Button key={o.key} aria-pressed={o.pressed} onClick={o.pick}>
            {o.text}
          </Button>
        ))}
      </div>
    </div>
  );

  return (
    <Modal title={t.settings} onClose={onClose} drawer>
      <div className="space-y-3">
        {choices(
          t.languageSwitch,
          (['en', 'ja'] as const).map((code) => ({
            key: code,
            text: code.toUpperCase(),
            pressed: language === code,
            pick: () => onLanguage(code),
          })),
        )}
        {choices(t.a11y.theme, [
          { key: 'dark', text: t.a11y.themeDark, pressed: settings.theme === 'dark', pick: () => onChange({ theme: 'dark' }) },
          { key: 'light', text: t.a11y.themeLight, pressed: settings.theme === 'light', pick: () => onChange({ theme: 'light' }) },
        ])}
        {settings.highContrast && <p className="text-fg-muted">{t.a11y.themeNote}</p>}
        {toggle(t.a11y.highContrast, settings.highContrast, (highContrast) => onChange({ highContrast }))}
        {toggle(t.a11y.reducedMotion, settings.reducedMotion, (reducedMotion) => onChange({ reducedMotion }))}
        {toggle(t.a11y.readableFont, settings.dyslexiaFont, (dyslexiaFont) => onChange({ dyslexiaFont }))}
        {choices(
          t.a11y.fontSize,
          FONT_SCALES.map((scale) => ({
            key: scale,
            text: `${Math.round(scale * 100)}%`,
            pressed: settings.fontScale === scale,
            pick: () => onChange({ fontScale: scale }),
          })),
        )}

        {isSpeechSupported() ? (
          <div className="space-y-2">
            {toggle(t.a11y.autoRead, settings.ttsEnabled, (ttsEnabled) => onChange({ ttsEnabled }))}
            <label className="block">
              {t.a11y.speechRate} <span className="tabular-nums">{settings.ttsRate.toFixed(1)}</span>
              <input
                type="range"
                className="block min-h-[44px] w-full"
                min={0.8}
                max={1.4}
                step={0.1}
                value={settings.ttsRate}
                onChange={(e) => onChange({ ttsRate: Number(e.target.value) })}
              />
            </label>
            <Button className="w-full sm:w-auto" onClick={() => speak(t.a11y.testVoiceText, language, settings.ttsRate)}>{t.a11y.testVoice}</Button>
          </div>
        ) : (
          <p className="text-fg-muted">{t.a11y.speechUnsupported}</p>
        )}

        {toggle(t.a11y.sound, !settings.muted, (on) => onChange({ muted: !on }))}

        {choices(`Deep Siege ${t.timerSpeed}`, [
          { key: 1, text: t.normal, pressed: settings.siegeTimerSpeed === 1, pick: () => onChange({ siegeTimerSpeed: 1 }) },
          { key: 0.5, text: t.zen, pressed: settings.siegeTimerSpeed === 0.5, pick: () => onChange({ siegeTimerSpeed: 0.5 }) },
        ])}

        <h3 className="font-bold">{t.a11y.shortcuts}</h3>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {t.a11y.shortcutList.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <Button className="w-full" onClick={onClose}>
          {t.close}
        </Button>
      </div>
    </Modal>
  );
}
