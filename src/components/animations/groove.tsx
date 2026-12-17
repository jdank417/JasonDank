import { draw, fade, keyframes, play, SYSTEM_FONT, type Scene, type Stop } from './kit';

// ---------------------------------------------------------------------------
// Groove, illustrated. Album tiles wait in a queue under the AI DJ's sparkle.
// A happy song plays and the AirPods barely move: the ring stops at 22% and
// the tile drops away. The DJ skips over the other happy song to pick a dark
// one, and now the AirPods bob on the beat, notes float up and the ring fills
// to 98%; the tile flies up to the shelf of songs you like, and the DJ lines
// up another like it.
// ---------------------------------------------------------------------------

const T = 16;
const PINK = '#ec4899';
const AMBER = '#f59e0b';

const STAGE = { x: 410, y: 206, s: 140 };
const SLOT = (i: number) => ({ x: 284 - i * 84, y: 296, s: 70 });
const SHELF = { x: 838, y: 142, s: 58 };
const POD = { x: 480, y: 96 };

/** Transform that moves a tile drawn on the stage to sit at `to`. */
const at = (to: { x: number; y: number; s: number }, lift = 0) =>
  `transform:translate(${to.x - STAGE.x}px,${to.y - STAGE.y - lift}px) scale(${(to.s / STAGE.s).toFixed(3)})`;
const HOME = 'transform:translate(0px,0px) scale(1)';

const TILES = {
  happy: ['#fde047', '#fb923c'],
  sunny: ['#fda4af', '#facc15'],
  dark: ['#7c3aed', '#0f0f1a'],
  dark2: ['#4338ca', '#111827'],
  red: ['#be123c', '#1f1020'],
  plum: ['#9333ea', '#1e1b4b'],
};

function tile(id: string, x: number, y: number, s: number, [a, b]: string[]) {
  return (
    <g>
      <defs>
        <linearGradient id={`gv-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={a} />
          <stop offset="1" stopColor={b} />
        </linearGradient>
      </defs>
      <rect x={x} y={y} width={s} height={s} rx={s * 0.16} fill={`url(#gv-${id})`} />
      <circle cx={x + s / 2} cy={y + s / 2} r={s * 0.3} fill="none" stroke="#fff" strokeOpacity="0.28" strokeWidth={s * 0.07} />
      <circle cx={x + s / 2} cy={y + s / 2} r={s * 0.06} fill="#fff" fillOpacity="0.6" />
    </g>
  );
}

/** A nod is a quick tip forward and back; `from`–`to` holds `count` of them. */
function nods(from: number, to: number, count: number, deg: number, jitter = false): Stop[] {
  const step = (to - from) / count;
  return Array.from({ length: count }, (_, i): Stop[] => {
    const d = jitter ? deg * [1, -0.6, 0.4, -1, 0.7, -0.3, 0.9, -0.5][i % 8] : deg;
    return [
      [+(from + i * step + step * 0.4).toFixed(2), `transform:rotate(${d}deg)`],
      [+(from + (i + 1) * step).toFixed(2), 'transform:rotate(0deg)'],
    ];
  }).flat();
}

const GROOVE: [number, number] = [52, 76];
const BEATS = 7;

export default function groove(): Scene {
  const beat = (GROOVE[1] - GROOVE[0]) / BEATS;
  const css = [
    // The happy song comes on, barely moves anyone, and drops away.
    keyframes('gv-happy', [[0, `${at(SLOT(0))};opacity:1`], [6, `${HOME};opacity:1`], [28, `${HOME};opacity:1`], [34, 'transform:translate(0px,130px) scale(1);opacity:0'], [100, 'transform:translate(0px,130px) scale(1);opacity:0']]),
    keyframes('gv-ringA', [[0, 'stroke-dashoffset:.22;opacity:1'], [8, 'stroke-dashoffset:.22'], [26, 'stroke-dashoffset:0;opacity:1'], [31, 'stroke-dashoffset:0;opacity:0'], [100, 'opacity:0']]),
    fade('gv-pctA', [18, 21, 28, 31]),
    fade('gv-skip', [27, 29, 34, 37]),
    keyframes('gv-ripA', [[0, 'opacity:0'], [8, 'opacity:.35'], [26, 'opacity:.35'], [28, 'opacity:0'], [100, 'opacity:0']]),

    // The DJ picks: the other happy song is passed over, a dark one lifts.
    keyframes('gv-sunny', [[0, 'opacity:1'], [35, 'opacity:1'], [38, 'opacity:.35'], [46, 'opacity:.35'], [50, 'opacity:1'], [100, 'opacity:1']]),
    draw('gv-arc1', [35, 40, 46, 48]),
    fade('gv-say1', [36, 39, 48, 51]),
    keyframes('gv-dj', [[0, 'transform:scale(1) rotate(0)'], [34, 'transform:scale(1) rotate(0)'], [37, 'transform:scale(1.35) rotate(45deg)'], [40, 'transform:scale(1) rotate(90deg)'], [85, 'transform:scale(1) rotate(90deg)'], [88, 'transform:scale(1.35) rotate(135deg)'], [91, 'transform:scale(1) rotate(180deg)'], [100, 'transform:scale(1) rotate(180deg)']]),

    // The dark song: on stage, then up to the shelf.
    keyframes('gv-dark', [
      [0, at(SLOT(2))],
      [38, at(SLOT(2))],
      [41, at(SLOT(2), 22)],
      [44, at(SLOT(2), 22)],
      [50, HOME],
      [GROOVE[1] + 2, HOME],
      [86, at(SHELF)],
      [94, `${at(SHELF)};opacity:1`],
      [97, `${at(SHELF)};opacity:0`],
      [98, `${at(SLOT(2))};opacity:0`],
      [100, `${at(SLOT(2))};opacity:1`],
    ]),
    keyframes('gv-pod', [[0, 'transform:rotate(0deg)'], [6, 'transform:rotate(0deg)'], ...nods(8, 26, 8, 3, true), ...nods(GROOVE[0], GROOVE[1], BEATS, 13), [100, 'transform:rotate(0deg)']]),
    keyframes('gv-ringB', [[0, 'stroke-dashoffset:.98;opacity:0'], [GROOVE[0], 'stroke-dashoffset:.98;opacity:1'], [GROOVE[1] - 2, 'stroke-dashoffset:0;opacity:1'], [GROOVE[1] + 2, 'stroke-dashoffset:0;opacity:1'], [GROOVE[1] + 5, 'stroke-dashoffset:0;opacity:0'], [100, 'stroke-dashoffset:.98;opacity:0']]),
    fade('gv-pctB', [GROOVE[1] - 6, GROOVE[1] - 3, GROOVE[1] + 2, GROOVE[1] + 5]),
    // Ripples and notes on every beat.
    keyframes('gv-ripB', [
      [0, 'opacity:0;transform:scale(.7)'],
      ...Array.from({ length: BEATS }, (_, i): Stop[] => {
        const t = GROOVE[0] + i * beat;
        return [[+t.toFixed(2), 'opacity:0;transform:scale(.7)'], [+(t + beat * 0.35).toFixed(2), 'opacity:.9;transform:scale(1)'], [+(t + beat * 0.95).toFixed(2), 'opacity:0;transform:scale(1.5)']];
      }).flat(),
      [100, 'opacity:0;transform:scale(1.5)'],
    ]),
    ...[0, 1, 2, 3, 4].map((n) => {
      const t = GROOVE[0] + 1 + n * 4.4;
      return keyframes(`gv-note${n}`, [[0, 'opacity:0;transform:translate(0,0)'], [t, 'opacity:0;transform:translate(0,0)'], [t + 1.5, 'opacity:1'], [t + 9, 'opacity:0;transform:translate(0,-90px)'], [100, 'opacity:0;transform:translate(0,-90px)']]);
    }),

    // It lands on the shelf and the DJ lines up another dark one.
    keyframes('gv-pop', [[0, 'opacity:0;transform:scale(.4)'], [85, 'opacity:0;transform:scale(.4)'], [87, 'opacity:1;transform:scale(1.2)'], [91, 'opacity:0;transform:scale(1.6)'], [100, 'opacity:0;transform:scale(1.6)']]),
    draw('gv-arc2', [86, 90, 94, 97]),
    fade('gv-say2', [87, 90, 94, 97]),
    keyframes('gv-next', [[0, 'transform:translateY(0)'], [88, 'transform:translateY(0)'], [91, 'transform:translateY(-22px)'], [95, 'transform:translateY(-22px)'], [98, 'transform:translateY(0)'], [100, 'transform:translateY(0)']]),
  ];

  const sparkle = (cx: number, cy: number, r: number) =>
    `M${cx} ${cy - r} C${cx + r * 0.18} ${cy - r * 0.18} ${cx + r * 0.18} ${cy - r * 0.18} ${cx + r} ${cy} C${cx + r * 0.18} ${cy + r * 0.18} ${cx + r * 0.18} ${cy + r * 0.18} ${cx} ${cy + r} C${cx - r * 0.18} ${cy + r * 0.18} ${cx - r * 0.18} ${cy + r * 0.18} ${cx - r} ${cy} C${cx - r * 0.18} ${cy - r * 0.18} ${cx - r * 0.18} ${cy - r * 0.18} ${cx} ${cy - r} Z`;

  const center = { x: STAGE.x + STAGE.s / 2, y: STAGE.y + STAGE.s / 2 };
  const ring = (frac: number, color: string, name: string, rest: number) => (
    <circle
      cx={center.x}
      cy={center.y}
      r="90"
      fill="none"
      stroke={color}
      strokeWidth="7"
      strokeLinecap="round"
      pathLength={1}
      strokeDasharray={`${frac} 1`}
      transform={`rotate(-90 ${center.x} ${center.y})`}
      style={play(name, T, { opacity: rest, strokeDashoffset: 0 })}
    />
  );

  const svg = (
    <g fontFamily={SYSTEM_FONT}>
      {/* The track the queue waits on */}
      <line x1="24" y1="374" x2="580" y2="374" strokeWidth="2" strokeLinecap="round" className="stroke-border" />

      {/* The AI DJ */}
      <g transform="translate(250 196)">
        <path d={sparkle(0, 0, 24)} fill="#a855f7" style={play('gv-dj', T, { transformBox: 'fill-box', transformOrigin: 'center' })} />
      </g>
      <text x="250" y="244" fontSize="14" fontWeight="800" textAnchor="middle" letterSpacing="1" fill="#a855f7">AI DJ</text>
      <path d="M238 220 C200 238 170 260 165 290" pathLength={1} fill="none" stroke="#a855f7" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="1" style={play('gv-arc1', T, { strokeDashoffset: 1 })} />
      <path d="M232 214 C160 226 90 250 81 290" pathLength={1} fill="none" stroke="#a855f7" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="1" style={play('gv-arc2', T, { strokeDashoffset: 1 })} />
      <g style={play('gv-say1', T, { opacity: 0 })}>
        <rect x="160" y="128" width="180" height="36" rx="18" fill="#a855f7" fillOpacity="0.16" />
        <text x="250" y="152" fontSize="16" fontWeight="700" textAnchor="middle" className="fill-foreground">something darker</text>
      </g>
      <g style={play('gv-say2', T, { opacity: 0 })}>
        <rect x="160" y="128" width="180" height="36" rx="18" fill="#a855f7" fillOpacity="0.16" />
        <text x="250" y="152" fontSize="16" fontWeight="700" textAnchor="middle" className="fill-foreground">more like this</text>
      </g>

      {/* The queue */}
      <g style={play('gv-next', T)}>{tile('q3', SLOT(3).x, SLOT(3).y, 70, TILES.dark2)}</g>
      <g style={play('gv-sunny', T)}>{tile('q1', SLOT(1).x, SLOT(1).y, 70, TILES.sunny)}</g>

      {/* Now playing */}
      <circle cx={center.x} cy={center.y} r="90" fill="none" strokeWidth="7" className="stroke-border" />
      {ring(0.22, AMBER, 'gv-ringA', 0)}
      {ring(0.98, PINK, 'gv-ringB', 1)}
      <g style={play('gv-happy', T, { opacity: 0, transformBox: 'view-box', transformOrigin: `${STAGE.x}px ${STAGE.y}px` })}>
        {tile('happy', STAGE.x, STAGE.y, STAGE.s, TILES.happy)}
      </g>
      <g style={play('gv-dark', T, { transformBox: 'view-box', transformOrigin: `${STAGE.x}px ${STAGE.y}px` })}>
        {tile('dark', STAGE.x, STAGE.y, STAGE.s, TILES.dark)}
      </g>
      <g style={play('gv-pctA', T, { opacity: 0 })}>
        <text x={center.x} y="416" fontSize="22" fontWeight="800" textAnchor="middle" fill={AMBER}>22%</text>
      </g>
      <g style={play('gv-pctB', T, { opacity: 1 })}>
        <text x={center.x} y="416" fontSize="22" fontWeight="800" textAnchor="middle" fill={PINK}>98% liked</text>
      </g>
      <g style={play('gv-skip', T, { opacity: 0 })}>
        <rect x="590" y="260" width="84" height="38" rx="19" fill={AMBER} fillOpacity="0.2" />
        <path d="M605 272 l8 7 -8 7 Z M614 272 l8 7 -8 7 Z M623 272 v14" fill={AMBER} stroke={AMBER} strokeWidth="1.5" strokeLinejoin="round" />
        <text x="632" y="285" fontSize="15" fontWeight="800" fill={AMBER}>skip</text>
      </g>
      {/* Notes floating up off the beat */}
      {[0, 1, 2, 3, 4].map((n) => {
        const x = [372, 588, 392, 572, 480][n];
        return (
          <g key={n} style={play(`gv-note${n}`, T, { opacity: 0 })}>
            <path d={`M${x} 236 v-24 l13 -4 v22`} fill="none" stroke={PINK} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            <ellipse cx={x - 4} cy="237" rx="5.5" ry="4.5" fill={PINK} />
            <ellipse cx={x + 9} cy="231" rx="5.5" ry="4.5" fill={PINK} />
          </g>
        );
      })}

      {/* The AirPods, moving with you */}
      {[-1, 1].map((side) => (
        <g key={side}>
          <path d={`M${POD.x + side * 74} ${POD.y - 24} a30 30 0 0 ${side > 0 ? 1 : 0} 0 52`} fill="none" stroke={AMBER} strokeWidth="3" strokeLinecap="round" style={play('gv-ripA', T, { opacity: 0 })} />
          <g style={play('gv-ripB', T, { opacity: 0, transformBox: 'view-box', transformOrigin: `${POD.x}px ${POD.y}px` })}>
            <path d={`M${POD.x + side * 82} ${POD.y - 34} a44 44 0 0 ${side > 0 ? 1 : 0} 0 72`} fill="none" stroke={PINK} strokeWidth="3.5" strokeLinecap="round" />
            <path d={`M${POD.x + side * 102} ${POD.y - 50} a64 64 0 0 ${side > 0 ? 1 : 0} 0 104`} fill="none" stroke={PINK} strokeWidth="3" strokeLinecap="round" strokeOpacity="0.5" />
          </g>
        </g>
      ))}
      <g style={play('gv-pod', T, { transformBox: 'view-box', transformOrigin: `${POD.x}px ${POD.y + 90}px` })}>
        {[-1, 1].map((side) => (
          <g key={side} transform={`translate(${POD.x + side * 34} ${POD.y}) scale(${side * 1.35} 1.35)`}>
            <ellipse cx="0" cy="-8" rx="20" ry="17" fill="#fff" stroke="#9ca3af" strokeWidth="2" />
            <ellipse cx="8" cy="-11" rx="5.5" ry="7" fill="#1f2937" fillOpacity="0.85" />
            <rect x="-17" y="-2" width="12" height="40" rx="6" fill="#fff" stroke="#9ca3af" strokeWidth="2" />
          </g>
        ))}
      </g>

      {/* The shelf of songs you like */}
      <line x1="700" y1="208" x2="936" y2="208" strokeWidth="4" strokeLinecap="round" className="stroke-foreground" strokeOpacity="0.7" />
      {tile('s1', 710, 142, 58, TILES.red)}
      {tile('s2', 774, 142, 58, TILES.plum)}
      <g transform={`translate(${SHELF.x + 29} 171)`}>
        <circle r="40" fill="none" stroke={PINK} strokeWidth="3" style={play('gv-pop', T, { opacity: 0, transformBox: 'fill-box', transformOrigin: 'center' })} />
      </g>
      <text x="818" y="240" fontSize="16" fontWeight="800" textAnchor="middle" className="fill-muted">your taste</text>
      <path d={sparkle(912, 112, 10)} fill={PINK} style={play('gv-pop', T, { opacity: 0, transformBox: 'fill-box', transformOrigin: 'center' })} />
      <path d={sparkle(930, 140, 7)} fill="#a855f7" style={play('gv-pop', T, { opacity: 0, transformBox: 'fill-box', transformOrigin: 'center' })} />
    </g>
  );
  return { css, svg };
}
