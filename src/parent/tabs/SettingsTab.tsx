import { LanguageSwitch } from '@/i18n/LanguageSwitch';
import { english } from '@/i18n/language';
import { useState } from 'react';
import { Button, Card, Cluster, Stack, Toggle } from '@/design-system';
import { useApp } from '@/core/store/app';
import { setMood } from '@/core/audio';
import { clear as clearStorage } from 'idb-keyval';
import { t } from '@/i18n';
import s from '../parent.module.css';
import { BackupControls } from './BackupControls';

/** Звук, движение, тема — и изтриване на всичко. */
export function SettingsTab() {
  const settings = useApp((st) => st.settings);
  const updateSettings = useApp((st) => st.updateSettings);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');
  const [resetting, setResetting] = useState(false);

  return (
    <div className={s.section}>
      <LanguageSwitch />
      {error ? (
        <p role="alert" className={s.error}>
          {error}
        </p>
      ) : null}
      <Card variant="flat">
        <Stack gap={2}>
          <Toggle
            label={t('parent.settings.sound')}
            checked={settings.sound}
            onChange={(on) => updateSettings({ sound: on })}
          />
          <Toggle
            label={
              english
                ? 'Use a local device voice when available'
                : 'Български глас от устройството, ако е наличен'
            }
            checked={settings.localVoice ?? english}
            onChange={(on) => updateSettings({ localVoice: on })}
          />
          <Toggle
            label={t('parent.settings.music')}
            hint={
              english
                ? "Plays in the children's menu, album and games. Pauses during listening games."
                : 'Свири в детското меню, албума и игрите. Спира при задачите за слушане.'
            }
            checked={settings.music}
            onChange={(on) => {
              updateSettings({ music: on });
              if (!on) setMood(null);
            }}
          />
          <Toggle
            label={t('parent.settings.voice')}
            hint={
              english
                ? 'Plays your messages of encouragement from My voice.'
                : 'Пуска записаните насърчителни реплики от раздел „Моят глас“.'
            }
            checked={settings.voice}
            onChange={(on) => updateSettings({ voice: on })}
          />
          <Toggle
            label={t('parent.settings.motion')}
            hint={
              english
                ? 'Limits movement and eliminates decorative animations.'
                : 'Ограничава движението и премахва декоративните анимации.'
            }
            checked={settings.reducedMotion}
            onChange={(on) => updateSettings({ reducedMotion: on })}
          />
          <Toggle
            label={t('parent.settings.mascot')}
            hint={
              english
                ? "The red panda walks into children's menus and responds to touch. It does not appear during a game."
                : 'Червената панда се разхожда в детските менюта и отговаря на докосване. Не се появява по време на игра.'
            }
            checked={settings.mascot}
            onChange={(on) => updateSettings({ mascot: on })}
          />
          <Toggle
            label={t('parent.settings.theme')}
            checked={settings.theme === 'dark'}
            // Самото прилагане живее в App.tsx, за да важи и след
            // презареждане. Тук се пази само изборът.
            onChange={(on) => updateSettings({ theme: on ? 'dark' : 'light' })}
          />
        </Stack>
      </Card>

      <BackupControls />
      <Card variant="flat">
        <Stack gap={3}>
          <strong className={s.danger}>{t('parent.reset.title')}</strong>
          <span className={s.muted}>{t('parent.reset.body')}</span>

          {confirming ? (
            <Cluster>
              <Button
                variant="danger"
                disabled={resetting}
                onClick={() => {
                  setResetting(true);
                  void clearStorage()
                    .then(() => window.location.reload())
                    .catch(() => {
                      setResetting(false);
                      setError(
                        english
                          ? 'The data could not be deleted. Check storage in the browser and try again.'
                          : 'Данните не можаха да се изтрият. Проверете съхранението в браузъра и опитайте отново.',
                      );
                    });
                }}
              >
                {t('action.delete')}
              </Button>
              <Button variant="quiet" onClick={() => setConfirming(false)}>
                {t('action.cancel')}
              </Button>
            </Cluster>
          ) : (
            <Cluster>
              <Button variant="quiet" onClick={() => setConfirming(true)}>
                {t('parent.reset.title')}
              </Button>
            </Cluster>
          )}
        </Stack>
      </Card>
    </div>
  );
}
