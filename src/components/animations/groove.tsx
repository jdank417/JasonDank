import { draw, drawn, fade, fromBottom, fromCenter, fromLeft, hide, keyframes, play, SYSTEM_FONT, type Scene } from './kit';

// ---------------------------------------------------------------------------
// Groove: a song plays, the listener nods along with AirPods in, the head
// motion turns out to be a steady rhythm at a musical rate, and the song climbs
// the Groove tab's ranking.
// ---------------------------------------------------------------------------

const T = 12;
/** The nodding runs over this stretch of the loop, in percent. */
const NOD_FROM = 12;
const NOD_TO = 66;
const NODS = 22;

const ROWS = [
  { title: 'Harbor Lights', artist: 'The Moorings', score: '88' },
  { title: 'Low Tide', artist: 'Ana Vale', score: '71' },
  { title: 'Night Drive', artist: 'Kite Club', score: '91', from: '54', playing: true },
  { title: 'Paper Boats', artist: 'Coastline', score: '40' },
];
const ROW_H = 54;

/** A head-motion trace: a steady nod with a little wobble, as rotation rate over time. */
function trace() {
  const points: string[] = [];
  for (let i = 0; i <= 120; i++) {
    const x = 360 + i * 2;
    const y = 312 + 24 * Math.sin(i * 0.52) + 4 * Math.sin(i * 1.9 + 1) + 3 * Math.sin(i * 0.11);
    points.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  return points.join(' ');
}

export default function groove(): Scene {
  const step = (NOD_TO - NOD_FROM) / NODS;
  const css = [
    // Nodding: tipped forward on each beat, then back up.
    keyframes('gv-nod', [
      [0, 'transform:rotate(0deg)'],
      [NOD_FROM, 'transform:rotate(0deg)'],
      ...Array.from({ length: NODS }, (_, i): [number, string][] => [
        [+(NOD_FROM + i * step + step / 2).toFixed(2), 'transform:rotate(9deg)'],
        [+(NOD_FROM + (i + 1) * step).toFixed(2), 'transform:rotate(0deg)'],
      ]).flat(),
      [100, 'transform:rotate(0deg)'],
    ]),
    keyframes('gv-wave', [
      [0, 'transform:scale(.6);opacity:0'],
      [NOD_FROM, 'transform:scale(.6);opacity:0'],
      [NOD_FROM + 3, 'transform:scale(1);opacity:.7'],
      [NOD_TO, 'transform:scale(1);opacity:.7'],
      [NOD_TO + 3, 'transform:scale(1.3);opacity:0'],
      [100, 'transform:scale(1.3);opacity:0'],
    ]),
    draw('gv-trace', [NOD_FROM, NOD_TO - 6, 94, 98]),
    fade('gv-still', [NOD_FROM + 6, NOD_FROM + 9, 94, 98]),
    fade('gv-rhythm', [NOD_TO - 6, NOD_TO - 3, 94, 98]),
    keyframes('gv-meter', [
      [0, 'transform:scaleY(.08)'],
      [NOD_FROM, 'transform:scaleY(.08)'],
      [NOD_TO - 4, 'transform:scaleY(.86)'],
      [94, 'transform:scaleY(.86)'],
      [99, 'transform:scaleY(.08)'],
      [100, 'transform:scaleY(.08)'],
    ]),
    keyframes('gv-scrub', [[0, 'transform:scaleX(.12)'], [100, 'transform:scaleX(.96)']]),
    // The song climbs from third to first; the two above it each move down a row.
    keyframes('gv-climb', [
      [0, `transform:translateY(${2 * ROW_H}px)`],
      [72, `transform:translateY(${2 * ROW_H}px)`],
      [80, 'transform:translateY(0)'],
      [94, 'transform:translateY(0)'],
      [99, `transform:translateY(${2 * ROW_H}px)`],
      [100, `transform:translateY(${2 * ROW_H}px)`],
    ]),
    keyframes('gv-drop', [
      [0, 'transform:translateY(0)'],
      [72, 'transform:translateY(0)'],
      [80, `transform:translateY(${ROW_H}px)`],
      [94, `transform:translateY(${ROW_H}px)`],
      [99, 'transform:translateY(0)'],
      [100, 'transform:translateY(0)'],
    ]),
    hide('gv-old', [68, 71, 95, 98]),
    fade('gv-new', [68, 71, 95, 98]),
    fade('gv-why', [80, 83, 94, 98]),
    fade('gv-next', [86, 89, 94, 98]),
  ];

  const nodding = play('gv-nod', T, { transformBox: 'view-box', transformOrigin: '470px 196px' }, 'ease-in-out');

  const svg = (
    <g fontFamily={SYSTEM_FONT}>
      <defs>
        <clipPath id="gv-screen">
          <rect x="68" y="22" width="184" height="396" rx="26" />
        </clipPath>
        <linearGradient id="gv-art" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f97316" />
          <stop offset="0.5" stopColor="#db2777" />
          <stop offset="1" stopColor="#4c1d95" />
        </linearGradient>
      </defs>

      {/* Now Playing */}
      <rect x="60" y="14" width="200" height="412" rx="34" fill="#101010" />
      <g clipPath="url(#gv-screen)">
        <rect x="68" y="22" width="184" height="396" fill="#17131c" />
        <rect x="132" y="30" width="56" height="16" rx="8" fill="#000" />
        <rect x="86" y="64" width="148" height="148" rx="14" fill="url(#gv-art)" />
        <circle cx="160" cy="138" r="38" fill="none" stroke="#fff" strokeOpacity="0.25" strokeWidth="10" />
        <circle cx="160" cy="138" r="8" fill="#fff" fillOpacity="0.5" />
        <text x="86" y="236" fontSize="15" fontWeight="800" fill="#fff">Night Drive</text>
        <text x="86" y="253" fontSize="11" fill="#fff" fillOpacity="0.55">Kite Club</text>
        {/* The on-device language model's tag for the song */}
        <rect x="148" y="243" width="86" height="14" rx="7" fill="#e879f9" fillOpacity="0.22" />
        <text x="191" y="253" fontSize="8" fontWeight="700" fill="#f5d0fe" textAnchor="middle">hype · energy 7</text>
        <rect x="86" y="268" width="148" height="4" rx="2" fill="#fff" fillOpacity="0.18" />
        <rect x="86" y="268" width="148" height="4" rx="2" fill="#fff" style={play('gv-scrub', T, { ...fromLeft, transform: 'scaleX(.96)' }, 'linear')} />
        {/* Previous, pause, next */}
        <path d="M112 296 v14 M128 296 l-12 7 12 7 Z" stroke="#fff" strokeWidth="2.5" fill="#fff" />
        <rect x="150" y="294" width="6" height="18" rx="2" fill="#fff" />
        <rect x="163" y="294" width="6" height="18" rx="2" fill="#fff" />
        <path d="M208 296 v14 M192 296 l12 7 -12 7 Z" stroke="#fff" strokeWidth="2.5" fill="#fff" />
        {/* The live groove meter */}
        <text x="86" y="344" fontSize="9" fontWeight="700" letterSpacing="1.2" fill="#fff" fillOpacity="0.55">GROOVE</text>
        {Array.from({ length: 12 }, (_, i) => (
          <g key={i}>
            <rect x={86 + i * 12.5} y="352" width="8" height="40" rx="3" fill="#fff" fillOpacity="0.1" />
            <rect
              x={86 + i * 12.5}
              y="352"
              width="8"
              height="40"
              rx="3"
              fill={i < 4 ? '#a78bfa' : i < 8 ? '#e879f9' : '#fb7185'}
              style={play('gv-meter', T, { ...fromBottom, transform: 'scaleY(.86)', animationDelay: `${-i * 0.04}s` })}
            />
          </g>
        ))}
        <rect x="110" y="400" width="100" height="4" rx="2" fill="#fff" fillOpacity="0.5" />
      </g>

      {/* The listener, nodding along with AirPods in */}
      <g>
        <circle cx="470" cy="128" r="54" fill="none" className="stroke-foreground" strokeOpacity="0.25" strokeWidth="2" style={play('gv-wave', T, { ...fromCenter, opacity: 0 })} />
        <path d="M418 236 C426 206 446 196 470 196 C494 196 514 206 522 236" fill="none" strokeWidth="3" className="stroke-foreground" strokeOpacity="0.55" />
        <g style={nodding}>
          <circle cx="470" cy="140" r="40" strokeWidth="3" className="fill-background stroke-foreground" strokeOpacity="0.7" />
          <path d="M470 150 q8 4 14 0" fill="none" strokeWidth="2.5" strokeLinecap="round" className="stroke-foreground" strokeOpacity="0.6" />
          <circle cx="484" cy="133" r="3" className="fill-foreground" fillOpacity="0.7" />
          {/* AirPod */}
          <rect x="452" y="134" width="11" height="15" rx="5" fill="#fff" stroke="#9ca3af" strokeWidth="1.5" />
          <rect x="455" y="148" width="5" height="12" rx="2.5" fill="#fff" stroke="#9ca3af" strokeWidth="1.5" />
        </g>
        <text x="528" y="124" fontSize="10" fontWeight="700" letterSpacing="1.2" className="fill-muted">AIRPODS · 25 HZ</text>
        <text x="528" y="143" fontSize="13" className="fill-foreground">head rotation,</text>
        <text x="528" y="160" fontSize="13" className="fill-foreground">three axes</text>
      </g>

      {/* The rhythm check */}
      <g>
        <line x1="360" y1="312" x2="600" y2="312" className="stroke-border" strokeDasharray="3 4" />
        <path d={trace()} pathLength={1} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinejoin="round" style={drawn('gv-trace', T)} />
        <g style={play('gv-still', T, { opacity: 1 })}>
          <text x="360" y="372" fontSize="11" className="fill-muted">not walking · not driving</text>
        </g>
        <g style={play('gv-rhythm', T, { opacity: 1 })}>
          <rect x="356" y="384" width="248" height="34" rx="10" className="fill-background stroke-border" />
          <text x="370" y="406" fontSize="13" fontWeight="700" className="fill-foreground">steady rhythm · 124 per min</text>
        </g>
      </g>

      {/* The Groove tab */}
      <g>
        <rect x="650.5" y="40.5" width="270" height="384" rx="16" className="fill-background stroke-border" />
        <text x="672" y="72" fontSize="10" fontWeight="700" letterSpacing="1.2" className="fill-muted">GROOVE · TOP SONGS</text>
        {ROWS.map((row, i) => (
          <g
            key={row.title}
            style={
              row.playing
                ? play('gv-climb', T, { transform: 'translateY(0)' })
                : i < 2
                  ? play('gv-drop', T, { transform: `translateY(${ROW_H}px)` })
                  : undefined
            }
          >
            <g transform={`translate(0 ${(row.playing ? 0 : i) * ROW_H})`}>
              <rect x="664" y="88" width="244" height="44" rx="10" fill={row.playing ? 'var(--accent)' : 'currentColor'} fillOpacity={row.playing ? 0.14 : 0.04} />
              <text x="678" y="107" fontSize="13" fontWeight="700" className="fill-foreground">{row.title}</text>
              <text x="678" y="123" fontSize="10" className="fill-muted">{row.artist}</text>
              <rect x="862" y="98" width="34" height="24" rx="12" fill={row.playing ? 'var(--accent)' : 'currentColor'} fillOpacity={row.playing ? 1 : 0.12} />
              {row.from ? (
                <>
                  <text x="879" y="114.5" fontSize="12" fontWeight="800" textAnchor="middle" fill="#fff" style={play('gv-old', T, { opacity: 0 })}>{row.from}</text>
                  <text x="879" y="114.5" fontSize="12" fontWeight="800" textAnchor="middle" fill="#fff" style={play('gv-new', T, { opacity: 1 })}>{row.score}</text>
                </>
              ) : (
                <text x="879" y="114.5" fontSize="12" fontWeight="800" textAnchor="middle" className="fill-foreground">{row.score}</text>
              )}
            </g>
          </g>
        ))}
        <g style={play('gv-why', T, { opacity: 1 })}>
          <text x="672" y="330" fontSize="10" fontWeight="700" letterSpacing="1.2" className="fill-muted">THE MODEL’S READ: LIKED IT</text>
          <text x="672" y="350" fontSize="12" className="fill-foreground">In rhythm 74% · nods at 124/min</text>
          <text x="672" y="368" fontSize="12" className="fill-foreground">Matched its energy · finished it</text>
        </g>
        <g style={play('gv-next', T, { opacity: 1 })}>
          <line x1="672" y1="384" x2="898" y2="384" className="stroke-border" />
          <text x="672" y="406" fontSize="11" fontWeight="700" fill="var(--accent)">AI DJ · up next: another hype song</text>
        </g>
      </g>
    </g>
  );
  return { css, svg };
}
