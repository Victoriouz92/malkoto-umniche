import { english } from '@/i18n/language';
import { useSyncExternalStore } from 'react';
import { useLocation } from 'react-router-dom';
import { Button } from '@/design-system';
import { applyAvailableUpdate, getPwaStatus, getServerPwaStatus, watchPwa } from '@/core/pwa';

export function PwaNotice() {
  const state = useSyncExternalStore(watchPwa, getPwaStatus, getServerPwaStatus);
  const { pathname } = useLocation();
  if (!state.updateAvailable || pathname.startsWith('/play/') || pathname === '/parent') return null;
  return (
    <aside className="update-notice" aria-label={(english ? "New version" : "Нова версия")}>
      <p>{english ? "A new version of the games is ready. Your progress is preserved." : "Нова версия на игрите е готова. Напредъкът ви се запазва."}</p>
      <Button variant="primary" size="sm" onClick={applyAvailableUpdate}>
        {english ? "Refresh Now" : "Обнови сега"}
      </Button>
    </aside>
  );
}
