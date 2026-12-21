import { execFileSync } from 'node:child_process';
import {
  missions,
  harder,
  taskFor,
  spoken,
  answerWords,
  pictures,
} from '../src/kid/missionData.ts';
import { readFileSync } from 'node:fs';
const lessons = JSON.parse(readFileSync('src/kid/lessons.json', 'utf8'));
const lines = Object.fromEntries(
  ['magnet', 'torch', 'mailbox'].map((key) => [key, lessons[key][0]]),
);
missions.forEach((m, i) => {
  lines['mission-' + i + '-first'] = m[3];
  lines['mission-' + i + '-advanced'] = harder[i][1];
  lines['mission-' + i + '-family'] = m[6];
});
for (const age of [3, 4, 5])
  missions.forEach((_, i) => (lines['mission-' + i + '-' + age] = taskFor(age, i)[1]));
answerWords.forEach((word, i) => {
  if (!spoken[word] && !pictures[word]) throw Error(word);
  lines['choice-' + i] = spoken[word] ?? word;
});
execFileSync('python', ['scripts/voice-guides.py', '--missions'], {
  input: JSON.stringify(lines),
  env: { ...process.env, PYTHONUTF8: '1' },
});
