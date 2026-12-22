import { english } from '@/i18n/language';
import { useState } from 'react';
import { Button, Card, Cluster, Stack } from '@/design-system';
import { useApp } from '@/core/store/app';
import { downloadJson } from '@/core/persistence/storage';
import { parseSavedState } from '@/core/persistence/savedState';
import type { AppState } from '@/core/store/types';
import s from '../parent.module.css';

export function BackupControls() {
  const [pending, setPending] = useState<AppState | null>(null);
  const [message, setMessage] = useState('');
  return (
    <Card variant="flat">
      <Stack gap={3}>
        <h2>{english ? "Backup" : "Резервно копие"}</h2>
        <p className={s.muted}>
          {english ? "Save profiles, progress, settings and your parent PIN in a private file. The backup excludes voice recordings and stays on your device." : "Запазете профилите, напредъка, настройките и родителския PIN във файл. Пазете го лично. Гласовите записи не се включват. Данните не се изпращат към сървър."}
        </p>
        <Cluster>
          <Button
            variant="soft"
            onClick={() => {
              const { version, profiles, activeProfileId, settings, pin, usage } =
                useApp.getState();
              downloadJson(
                {
                  format: 'malkoto-umniche-backup',
                  version: 1,
                  state: { version, profiles, activeProfileId, settings, pin, usage },
                },
                'umniche-backup.json',
              );
            }}
          >
            {english ? "Download backup" : "Изтегли резервно копие"}
          </Button>
          <label className={s.backupFile}>
            {english ? "Restore from file" : "Възстанови от файл"}
            <input
              type="file"
              accept=".json,application/json"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                setPending(null);
                setMessage('');
                if (!file) return;
                if (file.size > 2_000_000) {
                  setMessage((english ? "The file is too large. Choose a backup up to 2 MB." : 'Файлът е твърде голям. Изберете резервно копие до 2 MB.'));
                  return;
                }
                void file
                  .text()
                  .then((text) => {
                    const value: unknown = JSON.parse(text);
                    if (
                      !value ||
                      typeof value !== 'object' ||
                      !('format' in value) ||
                      value.format !== 'malkoto-umniche-backup' ||
                      !('version' in value) ||
                      value.version !== 1 ||
                      !('state' in value)
                    )
                      throw new Error('Invalid backup');
                    setPending(parseSavedState(value.state));
                  })
                  .catch(() =>
                    setMessage(
                      (english ? "This file is not a valid backup. Your current data is unchanged." : 'Този файл не е валидно резервно копие. Текущите данни са запазени.'),
                    ),
                  );
              }}
            />
          </label>
        </Cluster>
        {pending ? (
          <Stack gap={3}>
            <p>
              {english ? "Profiles in backup:" : "Копието съдържа"} {pending.profiles.length} {english ? "Restoring replaces current profiles, progress, settings and PIN. Download a backup first." : "профила. Възстановяването заменя текущите профили, напредък, настройки и PIN. Първо изтеглете копие на текущите данни."}
            </p>
            <Cluster>
              <Button
                variant="primary"
                onClick={() => {
                  useApp.setState(pending);
                  setPending(null);
                  setMessage(
                    (english ? "Backup restored. Use the restored PIN next time." : 'Резервното копие е възстановено. При следващ вход използвайте PIN-а от копието.'),
                  );
                }}
              >
                {english ? "Confirm restore" : "Потвърди възстановяването"}
              </Button>
              <Button variant="quiet" onClick={() => setPending(null)}>
                {english ? "Cancel" : "Отказ"}
              </Button>
            </Cluster>
          </Stack>
        ) : null}
        {message ? <p role="status">{message}</p> : null}
      </Stack>
    </Card>
  );
}
