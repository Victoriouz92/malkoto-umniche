import {execFileSync} from 'node:child_process';
import {missions,harder} from '../src/kid/missionData.ts';
const lines = {};
missions.forEach((m, i) => {
  lines['mission-' + i + '-first'] = m[3];
  lines['mission-' + i + '-advanced'] = harder[i][1];
  lines['mission-' + i + '-family'] = m[6];
});
execFileSync('python', ['scripts/voice-guides.py', '--missions'], {
  input: JSON.stringify(lines),
  env: { ...process.env, PYTHONUTF8: '1' },
});
