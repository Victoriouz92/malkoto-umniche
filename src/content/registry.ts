import { english } from '../i18n/language';
import { englishBoard } from '../i18n/boards';
import type { Activity } from './schema/activity';
import type { Category } from './schema/constants';

/**
 * Всички активности.
 *
 * Файлът, сложен в `activities/`, е регистриран още със слагането си —
 * няма списък, който да се разсинхронизира.
 *
 * Схемата се прилага САМО при разработка. В продукция `npm run check` вече
 * е минал върху същите файлове; повторната валидация на четиридесет (после
 * петстотин) JSON-а при всяко отваряне би била чиста загуба на време по
 * пътя към първия екран.
 */
const FILES: Record<string, unknown> = import.meta.glob('./activities/**/*.json', {
  eager: true,
  import: 'default',
});

const developmentSchema = import.meta.env.DEV ? (await import('./schema/activity')).activitySchema : null;

function load(): Activity[] {
  const out: Activity[] = [];

  for (const [path, raw] of Object.entries(FILES)) {
    if (developmentSchema) {
      const parsed = developmentSchema.safeParse(raw);
      if (!parsed.success) {
        console.error(`[content] Невалидна активност ${path}:`, parsed.error.issues);
        continue;
      }
      out.push(parsed.data);
    } else {
      out.push(raw as Activity);
    }
  }

  return out.sort((a, b) => a.difficulty - b.difficulty || a.id.localeCompare(b.id));
}

export const ACTIVITIES: readonly Activity[] = english ? load().map(englishBoard) : load();
const byId = new Map(ACTIVITIES.map((activity) => [activity.id, activity]));

export function activityById(id: string): Activity | null {
  return byId.get(id) ?? null;
}

export function activitiesInCategory(category: Category): Activity[] {
  return ACTIVITIES.filter((a) => a.category === category);
}

/** Категориите, в които изобщо има съдържание — празна плоскост е разочарование. */
export function populatedCategories(): Category[] {
  return [...new Set(ACTIVITIES.map((a) => a.category))];
}
