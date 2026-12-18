import type { Beat } from './schema';

// The same silhouettes appear on the stage, on the keys and in the score.
export function Player({ beat, full = false }: { beat: Beat; full?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox={full ? '0 0 100 104' : '4 0 92 79'}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {beat === 'drum' ? (
        <>
          <path
            fill="#E46328"
            d="M12 43 Q4 -9 19 6 L40 19 Q50 16 60 19 L81 6 Q96 -9 88 43 L96 55 Q51 99 4 55Z"
          />
          <path fill="#783747" d="M17 33 16 13 32 25M83 33 84 13 68 25" />
          <path fill="#FF993A" d="M4 55 Q22 9 50 18 Q80 9 96 55 Q48 102 4 55" />
          <path fill="#FFF2CD" d="M4 55 Q23 35 50 57 Q77 35 96 55 Q50 100 4 55" />
          <path fill="#482744" d="M43 54 Q50 50 57 54 Q51 65 43 54" />
          <path d="M45 62 Q50 69 55 62" stroke="#482744" strokeWidth="3" />
          <path d="M18 53h7M75 53h7" stroke="#FF9381" strokeWidth="5" />
          <path d="M23 18Q41 7 59 19L65 26Q42 18 23 25" fill="#148B81" />
        </>
      ) : beat === 'bell' ? (
        <>
          <path
            fill="#117B96"
            d="M15 46 Q1 35 3 55 Q8 73 31 68 M85 46Q99 35 97 55Q92 73 69 68"
          />
          <path
            fill="#36C7C4"
            d="M12 50Q11 19 42 15Q29 -2 48 5L54 13Q75 -1 64 17Q90 25 88 50Q84 78 50 77Q16 78 12 50"
          />
          <path fill="#E4FFEA" d="M18 57 Q38 42 50 49 Q62 42 82 57 Q75 78 50 77 Q25 78 18 57" />
          <path fill="#FFB52E" d="M38 51Q50 36 62 51L50 61Z" />
          <path d="M22 51h6M72 51h6" stroke="#FF9281" strokeWidth="6" />
        </>
      ) : (
        <>
          <path d="M64 5 A36 36 0 1 0 87 55 Q37 61 64 5" fill="#9277E2" />
          <path d="M35 42q6 7 12 0 M65 20h15l-15 14h15" stroke="#402969" strokeWidth="5" />
        </>
      )}
      {beat !== 'rest' &&
        [32, 68].map((x) => (
          <g key={x}>
            <ellipse cx={x} cy={39} rx={5} ry={7} fill="#382442" />
            <circle cx={x - 1} cy={37} r={1.8} fill="white" />
          </g>
        ))}
      {full && beat === 'drum' && (
        <>
          <path stroke="#70384B" strokeWidth="5" d="M10 82H90M10 95H90" />
          {[0, 1, 2, 3, 4].map((i) => (
            <rect
              key={i}
              x={12 + i * 16}
              y={76 + i}
              width="14"
              height={27 - i * 2}
              rx="4"
              fill={i % 2 ? '#FF9354' : '#FDC24A'}
              stroke="#9D4425"
              strokeWidth="2"
            />
          ))}
          <path stroke="#70384B" strokeWidth="4" d="M6 69L32 83M94 69L68 83" />
          <circle cx="32" cy="83" r="6" fill="#C53354" />
          <circle cx="68" cy="83" r="6" fill="#C53354" />
        </>
      )}
      {full && beat === 'bell' && (
        <g transform="rotate(29 50 58)">
          <rect
            x="45"
            y="54"
            width="57"
            height="11"
            rx="4"
            fill="#FFD866"
            stroke="#A55622"
            strokeWidth="2"
          />
          {[60, 70, 80, 90].map((x) => (
            <circle key={x} cx={x} cy="59" r="2.4" fill="#744331" />
          ))}
          <ellipse cx="65" cy="66" rx="7" ry="5" fill="#128795" />
          <ellipse cx="85" cy="66" rx="7" ry="5" fill="#128795" />
        </g>
      )}
    </svg>
  );
}
