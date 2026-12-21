import { english } from '@/i18n/language';
import { useEffect, useRef, useState } from 'react';
import { Asset } from '@/assets/Asset';
import { Button } from '@/design-system';
import type { EngineProps } from '../types';
import {
  DIRECTIONS,
  routeSolution,
  runRoute,
  type Direction,
  type RouteProgramParams,
} from './schema';
import shared from '../shared/engine.module.css';
import s from './Engine.module.css';

const ARROW: Record<Direction, string> = { up: '↑', right: '→', down: '↓', left: '←' };
const LABEL: Record<Direction, string> = {
  up: (english ? "Up" : 'Нагоре'),
  right: (english ? "Right" : 'Надясно'),
  down: (english ? "Down" : 'Надолу'),
  left: (english ? "Left" : 'Наляво'),
};

export function RouteProgramEngine({
  params,
  api,
  onComplete,
  onProgress,
}: EngineProps<RouteProgramParams>) {
  const [missionIndex, setMissionIndex] = useState(0);
  const mission = params.missions[missionIndex]!;
  const [editing, setEditing] = useState(false);
  const [commands, setCommands] = useState<Direction[]>([]);
  const [playback, setPlayback] = useState<ReturnType<typeof runRoute> | null>(null);
  const [frame, setFrame] = useState(0);
  const [running, setRunning] = useState(false);
  const [solved, setSolved] = useState(false);
  const [message, setMessage] = useState((english ? "Arrange the arrows." : 'Подреди стрелките.'));
  const [hint, setHint] = useState<Direction[] | null>(null);
  const attempts = useRef(0);
  const hints = useRef(0);
  const started = useRef(Date.now());
  const finished = useRef(false);

  useEffect(
    () => onProgress(missionIndex / params.missions.length),
    [missionIndex, params.missions.length, onProgress],
  );
  useEffect(() => {
    if (!running || !playback) return;
    const timer = setTimeout(() => {
      if (frame < playback.trace.length - 1) {
        setFrame((v) => v + 1);
        return;
      }
      setRunning(false);
      setSolved(playback.success);
      if (playback.success) {
        api.sfx('correct');
        setMessage((english ? "The train has arrived, your route is working." : 'Влакчето пристигна! Маршрутът ти работи.'));
      } else {
        api.sfx('soften');
        setMessage(
          playback.blockedAt >= 0
            ? (english ? `There's no way to move ${playback.blockedAt + 1}.` : `На стъпка ${playback.blockedAt + 1} няма път. Смени стрелката.`)
            : (english ? "Check the stop and the station." : 'Провери гарата и спирката.'),
        );
      }
    }, 650);
    return () => clearTimeout(timer);
  }, [running, playback, frame, api]);

  const cell = playback?.trace[frame] ?? mission.start;
  const edit = (next: Direction[]) => {
    if (next.length <= 5) setEditing(false);
    setCommands(next);
    setPlayback(null);
    setFrame(0);
    setMessage((english ? "Start the train." : 'Пусни влакчето.'));
  };
  const nextMission = () => {
    if (!solved || finished.current) return;
    if (missionIndex + 1 === params.missions.length) {
      finished.current = true;
      onProgress(1);
      api.celebrate();
      api.sfx('complete');
      onComplete({
        completed: true,
        durationMs: Date.now() - started.current,
        correct: params.missions.length,
        attempts: attempts.current,
        hintsUsed: hints.current,
      });
    } else {
      setMissionIndex((v) => v + 1);
      setEditing(false);
      setCommands([]);
      setPlayback(null);
      setFrame(0);
      setSolved(false);
      setHint(null);
      setMessage((english ? "New train station, set up a route for the train." : 'Нова гара! Подреди маршрут за влакчето.'));
    }
  };

  return (
    <div className={`${shared.stage} ${s.stage}`} data-long={commands.length > 5}>
      <p className={s.heading}>
        {english ? "Route" : "Маршрут"} {missionIndex + 1} {english ? "of" : "от"} {params.missions.length}
      </p>
      <p className={s.legend}>
        {english ? "⚑ Station · ▧ Barrier" : "⚑ Гара · ▧ Преграда"}
        {mission.stop !== undefined ? (english ? " · ★ first" : ' · Първо ★') : ''}
      </p>
      <div
        className={s.board}
        style={{ gridTemplateColumns: `repeat(${mission.size}, 1fr)` }}
        role="img"
        aria-label={(english ? `Map ${mission.size} of ${mission.size}. Train: row ${Math.floor(cell / mission.size) + 1}, column ${(cell % mission.size) + 1}.` : `Карта ${mission.size} на ${mission.size}. Влакче: ред ${Math.floor(cell / mission.size) + 1}, колона ${(cell % mission.size) + 1}.`)}
      >
        {Array.from({ length: mission.size ** 2 }, (_, i) => (
          <div
            key={i}
            className={s.cell}
            data-blocked={mission.blocks.includes(i)}
            data-current={cell === i}
          >
            {cell === i ? (
              <Asset id="vehicle.train" size="85%" />
            ) : mission.blocks.includes(i) ? (
              '▧'
            ) : i === mission.goal ? (
              '⚑'
            ) : i === mission.stop ? (
              '★'
            ) : playback?.trace.slice(0, frame).includes(i) ? (
              '·'
            ) : (
              ''
            )}
          </div>
        ))}
      </div>
      <details className={s.mapText} onToggle={() => setEditing(false)}>
        <summary>{english ? "Map description" : "Карта с думи"}</summary>
        {Array.from({ length: mission.size }, (_, row) => (
          <p key={row}>
            {english ? "Row" : "Ред"} {row + 1}:{' '}
            {Array.from({ length: mission.size }, (_, col) => {
              const i = row * mission.size + col;
              return `${col + 1} — ${i === mission.start ? (english ? "Start" : 'начало') : i === mission.goal ? (english ? "Train station" : 'гара') : i === mission.stop ? (english ? "star" : 'звезда') : mission.blocks.includes(i) ? (english ? "obstacle" : 'препятствие') : (english ? "Free" : 'свободно')}`;
            }).join('; ')}
          </p>
        ))}
      </details>
      <div
        data-editing={editing && !running && !solved}
        className={s.commands}
        aria-label={(english ? "Your commands." : "Твоите команди")}
      >
        {!commands.length && <span>{english ? "The arrows will line up here." : "Стрелките ще се подредят тук."}</span>}
        {commands.length > 5 && !running && !solved && (
          <button
            className={s.edit}
            type="button"
            aria-label={editing ? (english ? "To the map" : 'Към картата') : (english ? "Change Step" : 'Промени стъпка')}
            aria-expanded={editing}
            onClick={() => setEditing(!editing)}
          >
            {editing ? '✓' : '✎'}
          </button>
        )}
        {commands.length > 5 && (
          <span className={s.sequence}>
            {commands.map((dir, i) => (
              <b key={i} data-active={running && frame === i + 1}>
                {ARROW[dir]}
              </b>
            ))}
          </span>
        )}
        {commands.map((dir, i) => (
          <button
            key={i}
            type="button"
            disabled={running || solved}
            data-active={running && frame === i + 1}
            aria-label={(english ? `Step ${i + 1}: ${LABEL[dir]}. Press to remove.` : `Стъпка ${i + 1}: ${LABEL[dir]}. Натисни за премахване.`)}
            onClick={() => edit(commands.filter((_, index) => i !== index))}
          >
            <small>{i + 1}</small>
            {ARROW[dir]}
          </button>
        ))}
      </div>
      {!solved && (
        <div className={s.controls}>
          {DIRECTIONS.map((dir) => (
            <button
              key={dir}
              type="button"
              data-guide={!commands.length&&routeSolution(mission)?.[0]===dir||undefined}
              aria-label={LABEL[dir]}
              disabled={running || solved || commands.length >= params.maxCommands}
              onClick={() => {
                edit([...commands, dir]);
                api.sfx('pick');
              }}
            >
              {ARROW[dir]}
            </button>
          ))}
        </div>
      )}
      <p className={s.message} role="status">
        {commands.length >= params.maxCommands && !running && !solved && !playback
          ? (english ? "For a new arrow, remove one of the old ones." : 'За нова стрелка махни една от старите.')
          : message}
      </p>
      {!solved && (
        <div className={s.actions}>
          <Button
            disabled={running || solved || !commands.length}
            onClick={() => {
              attempts.current++;
              setPlayback(runRoute(mission, commands));
              setFrame(0);
              setRunning(true);
              setMessage((english ? "We follow your arrows..." : 'Следваме твоите стрелки…'));
            }}
          >
            {english ? "Go!" : "Пусни влакчето"}
          </Button>
          <Button
            variant="quiet"
            disabled={running || solved || !commands.length}
            onClick={() => edit(commands.slice(0, -1))}
          >
            {english ? "Undo" : "Върни стрелка"}
          </Button>
          <Button
            variant="quiet"
            disabled={running || solved}
            onClick={() => {
              if (!hint) hints.current++;
              setHint(routeSolution(mission));
            }}
          >
            {english ? "Show me" : "Покажи пример"}
          </Button>
        </div>
      )}
      {hint && !solved && (
        <p
          className={s.hint}
          aria-label={(english ? `Example: ${hint.map((dir) => LABEL[dir]).join(', ')}` : `Пример: ${hint.map((dir) => LABEL[dir]).join(', ')}`)}
        >
          {english ? "Example:" : "Пример:"} {hint.map((dir) => ARROW[dir]).join(' ')}
        </p>
      )}
      {solved && (
        <Button variant="primary" onClick={nextMission}>
          {missionIndex + 1 === params.missions.length ? (english ? "Done!" : 'Готово!') : (english ? "To the next station" : 'Към следващата гара')}
        </Button>
      )}
    </div>
  );
}
