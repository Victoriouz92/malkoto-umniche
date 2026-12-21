import { english, changeLanguage } from './language';
import styles from './LanguageSwitch.module.css';

export function LanguageSwitch() {
  const next = english ? 'bg' : 'en';
  return (
    <button
      className={styles.toggle}
      type="button"
      lang={next}
      aria-label={english ? 'На български' : 'Switch to English'}
      onClick={() => changeLanguage(next)}
    >
      {english ? 'БГ' : 'EN'}
    </button>
  );
}
