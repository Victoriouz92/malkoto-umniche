import { english } from '@/i18n/language';
/** Editorial starting points, not developmental requirements for individual children. */
export const AGE_STAGES: Record<number, string> = {
  2: (english ? "Try one step at a time with a few easy-to-tell-apart objects." : 'Първи открития: една стъпка, малко предмети и ясни разлики.'),
  3: (english ? "Match pairs, sort small groups and try simple patterns." : 'Свързване и групиране: малки количества, лесни редици и първи двойки.'),
  4: (english ? "Spot patterns, find hidden objects and remember sequences." : 'Откриване на правила: по-големи дъски, скрити предмети и редици по памет.'),
  5: (english ? "Plan ahead, try simple sums and remember things in reverse." : 'Малки предизвикателства: планиране, първо смятане и обратен ред.'),
  6: (english ? "Follow several clues, shop from memory and solve puzzles step by step." : 'Големи открития: повече условия, пазаруване по памет и задачи в няколко стъпки.'),
};
