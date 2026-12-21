import { english } from '@/i18n/language';
/** Editorial starting points, not developmental requirements for individual children. */
export const AGE_STAGES: Record<number, string> = {
  2: (english ? "First discoveries: one step, little objects and clear differences." : 'Първи открития: една стъпка, малко предмети и ясни разлики.'),
  3: (english ? "Connecting and grouping: small quantities, easy rows and first pairs." : 'Свързване и групиране: малки количества, лесни редици и първи двойки.'),
  4: (english ? "Finding rules: bigger boards, hidden objects and sequences by memory." : 'Откриване на правила: по-големи дъски, скрити предмети и редици по памет.'),
  5: (english ? "Plan ahead, try simple sums and remember things in reverse." : 'Малки предизвикателства: планиране, първо смятане и обратен ред.'),
  6: (english ? "Big discoveries: more conditions, memory shopping and tasks in several steps." : 'Големи открития: повече условия, пазаруване по памет и задачи в няколко стъпки.'),
};
