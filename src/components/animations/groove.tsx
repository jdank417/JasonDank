import { draw, drawn, fade, keyframes, play, fromLeft, SYSTEM_FONT, type Scene } from './kit';

// ---------------------------------------------------------------------------
// Groove: the loop the app runs on the iPhone. The listener skips a song and the
// AI DJ switches to something dark, saying why; the on-device language model's
// tags for the new song come up. AirPods motion streams in, the song's movement
// is summed up as features, the listener's own model weighs them into a read
// (and retrains on it), and the DJ stays dark for the next pick.
// ---------------------------------------------------------------------------

const T = 16;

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
const TAGS = ['energy 9', 'dark', 'heavy'];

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
    ...AXES.map((_, i) => draw(`gv-axis${i}`, [18 + i * 2, 44 + i * 2, 94, 98])),
    fade('gv-rhythm', [46, 49, 94, 98]),
    // Learn: features fill in, flow into the model, and it makes its read.
    ...FEATURES.map((_, i) => keyframes(`gv-feat${i}`, [
      [0, 'transform:scaleX(0)'],
      [38 + i * 3, 'transform:scaleX(0)'],
      [43 + i * 3, 'transform:scaleX(1)'],
      [94, 'transform:scaleX(1)'],
      [98, 'transform:scaleX(0)'],
      [100, 'transform:scaleX(0)'],
    ])),
    ...FEATURES.map((_, i) => draw(`gv-flow${i}`, [54 + i, 63 + i, 94, 98])),
    keyframes('gv-ring', [[0, 'stroke-dashoffset:.98'], [64, 'stroke-dashoffset:.98'], [72, 'stroke-dashoffset:0'], [94, 'stroke-dashoffset:0'], [98, 'stroke-dashoffset:.98'], [100, 'stroke-dashoffset:.98']]),
    fade('gv-read', [71, 74, 94, 98]),
    draw('gv-loop', [74, 80, 94, 98]),
    fade('gv-retrain', [77, 80, 94, 98]),
    // The DJ: a skip, the switch and its reason, the new song's tags, and later the next pick.
    draw('gv-strike', [3, 7, 94, 98]),
    fade('gv-skipped', [3, 6, 94, 98]),
    keyframes('gv-dim', [[0, 'opacity:1'], [6, 'opacity:1'], [9, 'opacity:.45'], [94, 'opacity:.45'], [98, 'opacity:1'], [100, 'opacity:1']]),
    fade('gv-why', [8, 11, 94, 98]),
    fade('gv-now', [12, 15, 94, 98]),
    ...TAGS.map((_, i) => keyframes(`gv-tag${i}`, [
      [0, 'opacity:0;transform:translateY(6px)'],
      [14 + i * 2, 'opacity:0;transform:translateY(6px)'],
      [17 + i * 2, 'opacity:1;transform:translateY(0)'],
      [94, 'opacity:1;transform:translateY(0)'],
      [98, 'opacity:0;transform:translateY(0)'],
      [100, 'opacity:0;transform:translateY(6px)'],
    ])),
    fade('gv-next', [82, 85, 94, 98]),
    fade('gv-stay', [86, 89, 94, 98]),
  ];

  const header = (x: number, label: string) => (
    <g>
      <circle cx={x + 3} cy="58" r="3" fill="var(--accent)" />
      <text x={x + 12} y="62" fontSize="11" fontWeight="700" letterSpacing="1.4" className="fill-muted">{label}</text>
    </g>
  );

  const svg = (
    <g fontFamily={SYSTEM_FONT}>
      {/* The three stages */}
      <rect x="32.5" y="32.5" width="232" height="376" rx="16" className="fill-background stroke-border" />
      <rect x="284.5" y="32.5" width="364" height="376" rx="16" className="fill-background stroke-border" />
      <rect x="668.5" y="32.5" width="260" height="376" rx="16" className="fill-background stroke-border" />
      {header(52, 'SENSE')}
      {header(304, 'LEARN · YOUR MODEL')}
      {header(688, 'AI DJ · ON-DEVICE LLM')}

      {/* AirPods motion */}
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
          <text x="148" y="382" fontSize="12" fontWeight="700" textAnchor="middle" className="fill-foreground">steady rhythm · 103/min</text>
        </g>
      </g>

      {/* Features weighed into the read */}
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
          strokeDasharray="0.98 1"
          transform={`rotate(-90 ${NODE.x} ${NODE.y})`}
          style={play('gv-ring', T, { strokeDashoffset: 0 })}
        />
        <g style={play('gv-read', T, { opacity: 1 })}>
          <text x={NODE.x} y={NODE.y + 6} fontSize="17" fontWeight="800" textAnchor="middle" className="fill-foreground">98%</text>
          <text x={NODE.x} y={NODE.y + 58} fontSize="12" fontWeight="700" textAnchor="middle" fill={POS}>liked it</text>
        </g>
        {/* Every song becomes training data. */}
        <path d={`M${NODE.x} ${NODE.y + 70} C${NODE.x} 372 520 374 330 374`} pathLength={1} fill="none" stroke="var(--accent)" strokeWidth="1.5" style={drawn('gv-loop', T)} />
        <g style={play('gv-retrain', T, { opacity: 1 })}>
          <path d="M338 368 l-9 6 9 6" fill="none" stroke="var(--accent)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          <text x="420" y="394" fontSize="11" textAnchor="middle" className="fill-muted">retrains after every song</text>
        </g>
      </g>

      {/* The AI DJ: skip, switch, say why */}
      <g>
        <g style={play('gv-dim', T, { opacity: 0.45 })}>
          <text x="688" y="96" fontSize="13" fontWeight="700" className="fill-foreground">Paper Boats</text>
          <text x="688" y="112" fontSize="11" className="fill-muted">happy · energy 8</text>
          <line x1="686" y1="91" x2="759" y2="91" pathLength={1} strokeWidth="1.5" className="stroke-foreground" style={drawn('gv-strike', T)} />
        </g>
        <g style={play('gv-skipped', T, { opacity: 1 })}>
          <rect x="852" y="82" width="58" height="20" rx="10" fill={POS} fillOpacity="0.16" />
          <path d="M862 87 l6 5 -6 5 Z M869 87 l6 5 -6 5 Z" fill={POS} />
          <text x="880" y="96" fontSize="10" fontWeight="700" fill={POS}>skip</text>
        </g>
        <g style={play('gv-why', T, { opacity: 1 })}>
          <rect x="684" y="126" width="228" height="48" rx="12" fill="var(--accent)" fillOpacity="0.14" />
          <text x="698" y="146" fontSize="12" className="fill-foreground">“You skipped, so switching</text>
          <text x="698" y="163" fontSize="12" className="fill-foreground">to something dark.”</text>
        </g>
        <g style={play('gv-now', T, { opacity: 1 })}>
          <text x="688" y="202" fontSize="10" fontWeight="700" letterSpacing="1.4" className="fill-muted">NOW PLAYING</text>
          <text x="688" y="222" fontSize="14" fontWeight="800" className="fill-foreground">Night Drive</text>
          <text x="688" y="238" fontSize="11" className="fill-muted">Kite Club</text>
        </g>
        {TAGS.map((tag, i) => {
          const x = 688 + [0, 72, 122][i];
          return (
            <g key={tag} style={play(`gv-tag${i}`, T, { opacity: 1 })}>
              <rect x={x} y="248" width={tag.length * 6.6 + 16} height="22" rx="11" fill="#a78bfa" fillOpacity="0.22" />
              <text x={x + 8} y="263" fontSize="11" fontWeight="700" className="fill-foreground">{tag}</text>
            </g>
          );
        })}
        <line x1="688" y1="290" x2="908" y2="290" className="stroke-border" />
        <g style={play('gv-next', T, { opacity: 1 })}>
          <text x="688" y="312" fontSize="10" fontWeight="700" letterSpacing="1.4" className="fill-muted">UP NEXT</text>
          <rect x="684" y="320" width="228" height="42" rx="10" fill="none" stroke="var(--accent)" strokeWidth="2" />
          <text x="698" y="338" fontSize="12" fontWeight="700" className="fill-foreground">Low Tide</text>
          <text x="698" y="353" fontSize="10" className="fill-muted">dark · energy 8</text>
        </g>
        <g style={play('gv-stay', T, { opacity: 1 })}>
          <text x="688" y="388" fontSize="11" className="fill-muted">“You’re nodding along, so staying dark.”</text>
        </g>
      </g>
    </g>
  );
  return { css, svg };
}
