import { draw, drawn, fade, keyframes, play, fromLeft, SYSTEM_FONT, type Scene } from './kit';

// ---------------------------------------------------------------------------
// Groove: the pipeline the app runs on the iPhone. AirPods motion comes in, the
// song's movement is summed up as features, the listener's own model weighs
// them into a read of whether they liked it (and retrains on it), then the
// on-device language model tags the song and the AI DJ picks what's next.
// ---------------------------------------------------------------------------

const T = 14;

/** Feature, this song's value (0–1), and the weight the model learned (from the app's Insights). */
const FEATURES: [string, number, number][] = [
  ['In-rhythm share', 0.74, 1.1],
  ['Peak strength', 0.82, 1.0],
  ['Intensity match', 0.68, 0.67],
  ['Longest groove', 0.6, 0.55],
  ['Comebacks', 0.3, 0.12],
  ['Tempo steadiness', 0.42, -0.46],
];
const AXES = [
  { color: '#ec4899', amp: 16, k: 0.42, phase: 0 },
  { color: '#a78bfa', amp: 9, k: 0.42, phase: 1.3 },
  { color: '#38bdf8', amp: 6, k: 0.84, phase: 0.6 },
];
const TAGS = ['energy 7', 'hype', 'driving'];
const NEXT = [
  { title: 'Low Tide', tag: 'hype · energy 8', match: '0.88', pick: true },
  { title: 'Paper Boats', tag: 'hype · energy 7', match: '0.81' },
  { title: 'Harbor Lights', tag: 'chill · energy 3', match: '0.34', faded: true },
];

const NODE = { x: 588, y: 206, r: 34 };
const POS = '#ec4899';
const NEG = '#38bdf8';

function wave(y: number, { amp, k, phase }: (typeof AXES)[number]) {
  const pts: string[] = [];
  for (let i = 0; i <= 100; i++) {
    const x = 52 + i * 1.9;
    const v = amp * Math.sin(i * k + phase) + amp * 0.25 * Math.sin(i * 1.7 + phase * 2);
    pts.push(`${i ? 'L' : 'M'}${x.toFixed(1)} ${(y + v).toFixed(1)}`);
  }
  return pts.join(' ');
}

export default function groove(): Scene {
  const css = [
    // Sense: the AirPods pulse and the three rotation axes stream in.
    keyframes('gv-pulse', [[0, 'opacity:0;transform:scale(.7)'], [4, 'opacity:.8'], [12, 'opacity:0;transform:scale(1.5)'], [100, 'opacity:0;transform:scale(1.5)']]),
    ...AXES.map((_, i) => draw(`gv-axis${i}`, [2 + i * 2, 30 + i * 2, 93, 97])),
    fade('gv-rhythm', [30, 33, 93, 97]),
    // Learn: features fill in, flow into the model, and it makes its read.
    ...FEATURES.map((_, i) => keyframes(`gv-feat${i}`, [
      [0, 'transform:scaleX(0)'],
      [24 + i * 3, 'transform:scaleX(0)'],
      [30 + i * 3, 'transform:scaleX(1)'],
      [93, 'transform:scaleX(1)'],
      [97, 'transform:scaleX(0)'],
      [100, 'transform:scaleX(0)'],
    ])),
    ...FEATURES.map((_, i) => draw(`gv-flow${i}`, [40 + i, 50 + i, 93, 97])),
    keyframes('gv-ring', [[0, 'stroke-dashoffset:.91'], [52, 'stroke-dashoffset:.91'], [62, 'stroke-dashoffset:0'], [93, 'stroke-dashoffset:0'], [97, 'stroke-dashoffset:.91'], [100, 'stroke-dashoffset:.91']]),
    fade('gv-read', [60, 63, 93, 97]),
    draw('gv-loop', [63, 69, 93, 97]),
    fade('gv-retrain', [66, 69, 93, 97]),
    // Pick: the language model tags the song, then the AI DJ chooses.
    ...TAGS.map((_, i) => keyframes(`gv-tag${i}`, [
      [0, 'opacity:0;transform:translateY(6px)'],
      [66 + i * 3, 'opacity:0;transform:translateY(6px)'],
      [69 + i * 3, 'opacity:1;transform:translateY(0)'],
      [93, 'opacity:1;transform:translateY(0)'],
      [97, 'opacity:0;transform:translateY(0)'],
      [100, 'opacity:0;transform:translateY(6px)'],
    ])),
    ...NEXT.map((_, i) => fade(`gv-next${i}`, [76 + i * 2, 79 + i * 2, 93, 97])),
    fade('gv-pick', [85, 87, 93, 97]),
  ];

  const header = (x: number, step: string, label: string) => (
    <text x={x} y="62" fontSize="11" fontWeight="700" letterSpacing="1.4" className="fill-muted">
      <tspan fill="var(--accent)">{step}</tspan>
      {`  ${label}`}
    </text>
  );

  const svg = (
    <g fontFamily={SYSTEM_FONT}>
      {/* The three stages */}
      <rect x="32.5" y="32.5" width="232" height="376" rx="16" className="fill-background stroke-border" />
      <rect x="284.5" y="32.5" width="364" height="376" rx="16" className="fill-background stroke-border" />
      <rect x="668.5" y="32.5" width="260" height="376" rx="16" className="fill-background stroke-border" />
      {header(52, '1', 'SENSE')}
      {header(304, '2', 'LEARN · YOUR MODEL')}
      {header(688, '3', 'PICK · ON-DEVICE LLM')}

      {/* 1 · AirPods motion */}
      <g>
        {[118, 178].map((cx, i) => (
          <g key={cx} transform={i ? `translate(${2 * cx} 0) scale(-1 1)` : undefined}>
            <circle cx={cx} cy="106" r="22" fill="none" stroke="var(--accent)" strokeWidth="1.5" style={play('gv-pulse', T / 7, { opacity: 0, transformBox: 'fill-box', transformOrigin: 'center' })} />
            <ellipse cx={cx} cy="100" rx="14" ry="12" fill="#fff" stroke="#9ca3af" strokeWidth="1.5" />
            <ellipse cx={cx + 6} cy="98" rx="4" ry="5" fill="#1f2937" fillOpacity="0.8" />
            <rect x={cx - 12} y="104" width="8" height="26" rx="4" fill="#fff" stroke="#9ca3af" strokeWidth="1.5" />
          </g>
        ))}
        <text x="148" y="158" fontSize="11" textAnchor="middle" className="fill-muted">head rotation · 25 Hz</text>
        {AXES.map((axis, i) => (
          <g key={i}>
            <text x="52" y={198 + i * 52} fontSize="10" fontWeight="700" className="fill-muted">{['pitch', 'roll', 'yaw'][i]}</text>
            <path d={wave(218 + i * 52, axis)} pathLength={1} fill="none" stroke={axis.color} strokeWidth="2" strokeLinejoin="round" style={drawn(`gv-axis${i}`, T)} />
          </g>
        ))}
        <g style={play('gv-rhythm', T, { opacity: 1 })}>
          <rect x="50" y="362" width="196" height="30" rx="9" fill="var(--accent)" fillOpacity="0.14" />
          <text x="148" y="382" fontSize="12" fontWeight="700" textAnchor="middle" className="fill-foreground">steady rhythm · 124/min</text>
        </g>
      </g>

      {/* 2 · Features weighed into the read */}
      <g>
        {FEATURES.map(([label, value, weight], i) => {
          const y = 96 + i * 44;
          const start = 448;
          const mid = (start + NODE.x) / 2;
          return (
            <g key={label}>
              <text x="304" y={y} fontSize="12" className="fill-foreground">{label}</text>
              <rect x="304" y={y + 8} width="128" height="6" rx="3" className="fill-foreground" fillOpacity="0.08" />
              <rect x="304" y={y + 8} width={128 * value} height="6" rx="3" fill={weight >= 0 ? POS : NEG} style={play(`gv-feat${i}`, T, { ...fromLeft, transform: 'scaleX(1)' })} />
              <path
                d={`M${start} ${y + 11} C${mid} ${y + 11} ${mid} ${NODE.y} ${NODE.x - NODE.r} ${NODE.y}`}
                pathLength={1}
                fill="none"
                stroke={weight >= 0 ? POS : NEG}
                strokeOpacity="0.75"
                strokeWidth={1 + Math.abs(weight) * 3.2}
                strokeLinecap="round"
                style={drawn(`gv-flow${i}`, T)}
              />
              <text x="444" y={y} fontSize="10" textAnchor="end" className="fill-muted">{`${weight >= 0 ? '+' : '−'}${Math.abs(weight).toFixed(2)}`}</text>
            </g>
          );
        })}
        <circle cx={NODE.x} cy={NODE.y} r={NODE.r} strokeWidth="7" className="stroke-border" fill="none" />
        <circle
          cx={NODE.x}
          cy={NODE.y}
          r={NODE.r}
          fill="none"
          stroke={POS}
          strokeWidth="7"
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray="0.91 1"
          transform={`rotate(-90 ${NODE.x} ${NODE.y})`}
          style={play('gv-ring', T, { strokeDashoffset: 0 })}
        />
        <g style={play('gv-read', T, { opacity: 1 })}>
          <text x={NODE.x} y={NODE.y + 6} fontSize="18" fontWeight="800" textAnchor="middle" className="fill-foreground">91</text>
          <text x={NODE.x} y={NODE.y + 58} fontSize="12" fontWeight="700" textAnchor="middle" fill={POS}>liked it</text>
        </g>
        {/* Every song becomes training data. */}
        <path d={`M${NODE.x} ${NODE.y + 70} C${NODE.x} 372 520 374 330 374`} pathLength={1} fill="none" stroke="var(--accent)" strokeWidth="1.5" style={drawn('gv-loop', T)} />
        <g style={play('gv-retrain', T, { opacity: 1 })}>
          <path d="M338 368 l-9 6 9 6" fill="none" stroke="var(--accent)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          <text x="420" y="394" fontSize="11" textAnchor="middle" className="fill-muted">retrains after every song</text>
        </g>
      </g>

      {/* 3 · Tag the song, pick the next one */}
      <g>
        <text x="688" y="98" fontSize="14" fontWeight="800" className="fill-foreground">Night Drive</text>
        <text x="688" y="115" fontSize="11" className="fill-muted">Kite Club</text>
        {TAGS.map((tag, i) => {
          const x = 688 + [0, 70, 118][i];
          return (
            <g key={tag} style={play(`gv-tag${i}`, T, { opacity: 1 })}>
              <rect x={x} y="128" width={tag.length * 6.6 + 16} height="22" rx="11" fill="#a78bfa" fillOpacity="0.22" />
              <text x={x + 8} y="143" fontSize="11" fontWeight="700" className="fill-foreground">{tag}</text>
            </g>
          );
        })}
        <line x1="688" y1="172" x2="908" y2="172" className="stroke-border" />
        <text x="688" y="196" fontSize="11" fontWeight="700" letterSpacing="1.4" className="fill-muted">AI DJ · UP NEXT</text>
        {NEXT.map((song, i) => {
          const y = 210 + i * 50;
          return (
            <g key={song.title} style={play(`gv-next${i}`, T, { opacity: 1 })} opacity={song.faded ? 0.5 : 1}>
              <rect x="684" y={y} width="228" height="42" rx="10" className="fill-foreground" fillOpacity="0.05" />
              {song.pick && <rect x="684" y={y} width="228" height="42" rx="10" fill="none" stroke="var(--accent)" strokeWidth="2" style={play('gv-pick', T, { opacity: 1 })} />}
              <text x="698" y={y + 18} fontSize="12" fontWeight="700" className="fill-foreground">{song.title}</text>
              <text x="698" y={y + 33} fontSize="10" className="fill-muted">{song.tag}</text>
              <text x="898" y={y + 26} fontSize="12" fontWeight="700" textAnchor="end" className="fill-foreground">{song.match}</text>
            </g>
          );
        })}
        <g style={play('gv-pick', T, { opacity: 1 })}>
          <text x="688" y="384" fontSize="11" className="fill-muted">picked on the phone · blends in over 6 s</text>
        </g>
      </g>
    </g>
  );
  return { css, svg };
}
