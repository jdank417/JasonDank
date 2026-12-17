import type { ReactNode } from 'react';
import { draw, drawn, fade, hide, keyframes, play, fromBottom, SYSTEM_FONT, type Scene } from './kit';

// ---------------------------------------------------------------------------
// Groove, told in four steps with one caption at a time:
//   1. A song you're not feeling: no rhythm in the AirPods, a low read, a skip.
//   2. The AI DJ changes course and says why; the language model tags the new song.
//   3. You start nodding: a steady rhythm, the vibe meter climbs, a 98% read.
//   4. It retrains on that, and picks the next song, again saying why.
// The Now Playing card in the middle follows the app's own screen. The log on
// the right is what the on-device AI did, one line per step.
// ---------------------------------------------------------------------------

const T = 18;
/** Every step's state holds until the loop resets here, in percent. */
const END: [number, number] = [94, 98];

const STEPS = [
  { title: 'A song you’re not feeling', at: [0, 2, 20, 23] },
  { title: 'The AI DJ changes course, and says why', at: [23, 25, 43, 46] },
  { title: 'You start nodding along', at: [46, 48, 68, 71] },
  { title: 'It learns from that, and keeps it going', at: [71, 73, ...END] },
];

const PINK = '#ec4899';
const AMBER = '#d97706';
const CARD = '#18181b';

/** Bar heights for the vibe meter: barely moving, then grooving. */
const LOW = [6, 10, 5, 8, 4, 12, 6, 5, 9, 4, 7, 5, 10, 6, 4, 8, 5, 7, 4, 6, 5];
const HIGH = [18, 26, 22, 34, 30, 40, 36, 44, 38, 46, 42, 50, 44, 48, 52, 46, 50, 54, 48, 52, 54];

function trace(steady: boolean) {
  const pts: string[] = [];
  for (let i = 0; i <= 110; i++) {
    const x = 58 + i * 2;
    const v = steady
      ? 26 * Math.sin(i * 0.36) + 4 * Math.sin(i * 1.3)
      : 9 * Math.sin(i * 0.9) * Math.sin(i * 0.07) + 7 * Math.sin(i * 2.3 + 1) * Math.sin(i * 0.13 + 2) + (i > 60 && i < 70 ? 14 * Math.sin((i - 60) * 0.31) : 0);
    pts.push(`${i ? 'L' : 'M'}${x.toFixed(1)} ${(250 + v).toFixed(1)}`);
  }
  return pts.join(' ');
}

const show = (name: string, [a, b]: [number, number]) => fade(name, [a, b, ...END]);

export default function groove(): Scene {
  const css = [
    ...STEPS.map((step, i) => fade(`gv-step${i}`, step.at)),
    ...STEPS.map((step, i) => show(`gv-dot${i}`, [step.at[0], step.at[1]])),

    // 1 · not feeling it
    hide('gv-songA', [22, 25, 97, 99]),
    fade('gv-meterA', [3, 7, 22, 25]),
    draw('gv-traceA', [2, 18, 22, 25]),
    fade('gv-flat', [10, 13, 22, 25]),
    fade('gv-readA', [8, 11, 22, 25]),
    keyframes('gv-skip', [[0, 'opacity:0;transform:scale(.6)'], [16, 'opacity:0;transform:scale(.6)'], [18, 'opacity:1;transform:scale(1)'], [21, 'opacity:0;transform:scale(1.6)'], [100, 'opacity:0;transform:scale(1.6)']]),
    show('gv-log0', [9, 12]),

    // 2 · the DJ switches and says why; the new song is tagged
    show('gv-songB', [25, 28]),
    show('gv-why', [26, 29]),
    show('gv-log1', [26, 29]),
    show('gv-tags', [32, 35]),
    show('gv-log2', [32, 35]),

    // 3 · nodding along
    draw('gv-traceB', [46, 60, ...END]),
    show('gv-steady', [58, 61]),
    ...HIGH.map((_, i) => keyframes(`gv-bar${i}`, [
      [0, 'transform:scaleY(.05)'],
      [49 + i * 0.6, 'transform:scaleY(.05)'],
      [53 + i * 0.6, 'transform:scaleY(1)'],
      [END[0], 'transform:scaleY(1)'],
      [END[1], 'transform:scaleY(.05)'],
      [100, 'transform:scaleY(.05)'],
    ])),
    show('gv-ringB', [48, 50]),
    keyframes('gv-fill', [[0, 'stroke-dashoffset:.98'], [50, 'stroke-dashoffset:.98'], [64, 'stroke-dashoffset:0'], [END[0], 'stroke-dashoffset:0'], [END[1], 'stroke-dashoffset:.98'], [100, 'stroke-dashoffset:.98']]),
    show('gv-readB', [62, 65]),
    show('gv-log3', [62, 65]),

    // 4 · retrain, pick the next one
    show('gv-log4', [73, 76]),
    keyframes('gv-spin', [[0, 'transform:rotate(0)'], [73, 'transform:rotate(0)'], [80, 'transform:rotate(360deg)'], [100, 'transform:rotate(360deg)']]),
    show('gv-log5', [80, 83]),
    show('gv-log6', [84, 87]),
  ];

  const log = (i: number, y: number, color: string, children: ReactNode) => (
    <g style={play(`gv-log${i}`, T, { opacity: 1 })}>
      <circle cx="686" cy={y - 4} r="3.5" fill={color} />
      {children}
    </g>
  );

  const svg = (
    <g fontFamily={SYSTEM_FONT}>
      {/* The caption for each step, and where we are */}
      {STEPS.map((step, i) => (
        <g key={step.title} style={play(`gv-step${i}`, T, { opacity: i === 3 ? 1 : 0 })}>
          <circle cx="50" cy="46" r="13" fill="var(--accent)" />
          <text x="50" y="51" fontSize="14" fontWeight="800" textAnchor="middle" fill="#fff">{i + 1}</text>
          <text x="74" y="52" fontSize="19" fontWeight="800" className="fill-foreground">{step.title}</text>
        </g>
      ))}
      {STEPS.map((step, i) => (
        <g key={i}>
          <rect x={828 + i * 25} y="43" width="20" height="5" rx="2.5" className="fill-foreground" fillOpacity="0.12" />
          <rect x={828 + i * 25} y="43" width="20" height="5" rx="2.5" fill="var(--accent)" style={play(`gv-dot${i}`, T, { opacity: 1 })} />
        </g>
      ))}

      {/* Your AirPods */}
      <rect x="36.5" y="80.5" width="260" height="336" rx="18" className="fill-background stroke-border" />
      <text x="56" y="108" fontSize="11" fontWeight="700" letterSpacing="1.4" className="fill-muted">YOUR AIRPODS</text>
      {[146, 186].map((cx, i) => (
        <g key={cx} transform={i ? `translate(${2 * cx} 0) scale(-1 1)` : undefined}>
          <ellipse cx={cx} cy="138" rx="11" ry="9.5" fill="#fff" stroke="#9ca3af" strokeWidth="1.5" />
          <ellipse cx={cx + 5} cy="136" rx="3" ry="4" fill="#1f2937" fillOpacity="0.8" />
          <rect x={cx - 9.5} y="141" width="6.5" height="20" rx="3.2" fill="#fff" stroke="#9ca3af" strokeWidth="1.5" />
        </g>
      ))}
      <text x="166" y="186" fontSize="11" textAnchor="middle" className="fill-muted">head movement, 25 times a second</text>
      <line x1="58" y1="250" x2="278" y2="250" className="stroke-border" strokeDasharray="3 4" />
      <path d={trace(false)} pathLength={1} fill="none" stroke={AMBER} strokeWidth="2" strokeLinejoin="round" style={play('gv-traceA', T, { strokeDasharray: 1, strokeDashoffset: 1 })} />
      <path d={trace(true)} pathLength={1} fill="none" stroke={PINK} strokeWidth="2.5" strokeLinejoin="round" style={drawn('gv-traceB', T)} />
      <g style={play('gv-flat', T, { opacity: 0 })}>
        <text x="166" y="330" fontSize="14" fontWeight="700" textAnchor="middle" fill={AMBER}>no steady rhythm</text>
      </g>
      <g style={play('gv-steady', T, { opacity: 1 })}>
        <rect x="70" y="310" width="192" height="30" rx="10" fill={PINK} fillOpacity="0.14" />
        <text x="166" y="330" fontSize="14" fontWeight="700" textAnchor="middle" fill={PINK}>nodding · 103/min</text>
      </g>
      <text x="166" y="392" fontSize="11" textAnchor="middle" className="fill-muted">walking and driving don’t count</text>

      {/* Now Playing, as the app shows it */}
      <rect x="322" y="80" width="316" height="336" rx="26" fill={CARD} />
      <defs>
        <linearGradient id="gv-artA" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fde047" />
          <stop offset="1" stopColor="#fb923c" />
        </linearGradient>
        <linearGradient id="gv-artB" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7c3aed" />
          <stop offset="1" stopColor="#111827" />
        </linearGradient>
      </defs>
      <g style={play('gv-songA', T, { opacity: 0 })}>
        <rect x="342" y="100" width="60" height="60" rx="10" fill="url(#gv-artA)" />
        <text x="416" y="120" fontSize="14" fontWeight="800" fill="#fff">Golden Days</text>
        <text x="416" y="137" fontSize="11" fill="#fff" fillOpacity="0.55">The Moorings</text>
        <rect x="416" y="146" width="116" height="18" rx="9" fill="#a855f7" fillOpacity="0.25" />
        <text x="426" y="159" fontSize="10" fontWeight="700" fill="#e9d5ff">⚡ 8 · happy · bright</text>
        <text x="342" y="378" fontSize="11" fill="#fff" fillOpacity="0.55">Picked for you: something happy</text>
      </g>
      <g style={play('gv-songB', T, { opacity: 1 })}>
        <rect x="342" y="100" width="60" height="60" rx="10" fill="url(#gv-artB)" />
        <text x="416" y="120" fontSize="14" fontWeight="800" fill="#fff">Night Drive</text>
        <text x="416" y="137" fontSize="11" fill="#fff" fillOpacity="0.55">Kite Club</text>
      </g>
      <g style={play('gv-tags', T, { opacity: 1 })}>
        <rect x="416" y="146" width="112" height="18" rx="9" fill="#a855f7" fillOpacity="0.25" />
        <text x="426" y="159" fontSize="10" fontWeight="700" fill="#e9d5ff">⚡ 9 · dark · heavy</text>
      </g>
      <g style={play('gv-why', T, { opacity: 1 })}>
        <text x="342" y="378" fontSize="11" fill="#fff" fillOpacity="0.7">Picked for you: you skipped, so</text>
        <text x="342" y="393" fontSize="11" fill="#fff" fillOpacity="0.7">switching to something dark</text>
      </g>
      {/* Skip */}
      <path d="M592 124 l9 7 -9 7 Z M602 124 l9 7 -9 7 Z M613 124 v14" fill="#fff" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx="603" cy="131" r="18" fill="none" stroke={PINK} strokeWidth="2.5" style={play('gv-skip', T, { opacity: 0, transformBox: 'fill-box', transformOrigin: 'center' })} />

      <line x1="342" y1="180" x2="618" y2="180" stroke="#fff" strokeOpacity="0.1" />
      {/* The movement read */}
      <circle cx="372" cy="220" r="22" fill="none" stroke="#fff" strokeOpacity="0.12" strokeWidth="6" />
      <g style={play('gv-readA', T, { opacity: 0 })}>
        <circle cx="372" cy="220" r="22" fill="none" stroke={AMBER} strokeWidth="6" strokeLinecap="round" pathLength={1} strokeDasharray="0.22 1" transform="rotate(-90 372 220)" />
        <text x="372" y="225" fontSize="13" fontWeight="800" textAnchor="middle" fill="#fff">22%</text>
        <text x="408" y="216" fontSize="13" fontWeight="700" fill="#fff">Movement says 22% liked</text>
        <text x="408" y="233" fontSize="11" fill="#fff" fillOpacity="0.55">Barely moving</text>
      </g>
      <g style={play('gv-ringB', T, { opacity: 1 })}>
        <circle cx="372" cy="220" r="22" fill="none" stroke={PINK} strokeWidth="6" strokeLinecap="round" pathLength={1} strokeDasharray="0.98 1" transform="rotate(-90 372 220)" style={play('gv-fill', T, { strokeDashoffset: 0 })} />
      </g>
      <g style={play('gv-readB', T, { opacity: 1 })}>
        <text x="372" y="225" fontSize="13" fontWeight="800" textAnchor="middle" fill="#fff">98%</text>
        <text x="408" y="216" fontSize="13" fontWeight="700" fill="#fff">Movement says 98% liked</text>
        <text x="408" y="233" fontSize="11" fill="#fff" fillOpacity="0.55">Nodding ~103/min</text>
      </g>
      {/* The live vibe meter */}
      <text x="342" y="266" fontSize="9" fontWeight="700" letterSpacing="1.2" fill="#fff" fillOpacity="0.45">VIBE</text>
      <g style={play('gv-meterA', T, { opacity: 0 })}>
        {LOW.map((h, i) => (
          <rect key={i} x={342 + i * 13.2} y={326 - h} width="8" height={h} rx="3" fill={AMBER} />
        ))}
      </g>
      {HIGH.map((h, i) => (
        <rect key={i} x={342 + i * 13.2} y={326 - h} width="8" height={h} rx="3" fill={PINK} style={play(`gv-bar${i}`, T, { ...fromBottom, transform: 'scaleY(1)' })} />
      ))}
      <line x1="342" y1="342" x2="618" y2="342" stroke="#fff" strokeOpacity="0.1" />
      <text x="342" y="362" fontSize="12" fontWeight="700" fill="#fff">✦ Groove Mode</text>
      <rect x="588" y="350" width="30" height="17" rx="8.5" fill={PINK} />
      <circle cx="609" cy="358.5" r="6.5" fill="#fff" />

      {/* What the on-device AI did */}
      <rect x="664.5" y="80.5" width="260" height="336" rx="18" className="fill-background stroke-border" />
      <text x="682" y="108" fontSize="11" fontWeight="700" letterSpacing="1.4" className="fill-muted">ON-DEVICE AI</text>
      {log(0, 138, AMBER, <text x="698" y="138" fontSize="12" className="fill-foreground">Read: 22% liked. Skipped.</text>)}
      {log(1, 166, 'var(--accent)', (
        <>
          <rect x="694" y="152" width="214" height="44" rx="10" fill="var(--accent)" fillOpacity="0.14" />
          <text x="704" y="170" fontSize="12" className="fill-foreground">“You skipped, so switching</text>
          <text x="704" y="186" fontSize="12" className="fill-foreground">to something dark.”</text>
        </>
      ))}
      {log(2, 220, '#a855f7', <text x="698" y="220" fontSize="12" className="fill-foreground">Tagged it: 9 · dark · heavy</text>)}
      {log(3, 252, PINK, <text x="698" y="252" fontSize="12" fontWeight="700" fill={PINK}>Read: 98% liked</text>)}
      {log(4, 284, 'var(--accent)', (
        <>
          <text x="698" y="284" fontSize="12" className="fill-foreground">Retrained your model</text>
          <path d="M876 274 a7 7 0 1 1 -6 3.5 M870 274 v4 h4" fill="none" stroke="var(--accent)" strokeWidth="1.8" strokeLinecap="round" style={play('gv-spin', T, { transformBox: 'fill-box', transformOrigin: 'center' })} />
        </>
      ))}
      {log(5, 316, 'var(--accent)', (
        <>
          <text x="698" y="316" fontSize="12" className="fill-foreground">Up next: <tspan fontWeight="700">Low Tide</tspan></text>
          <text x="698" y="333" fontSize="11" className="fill-muted">dark · energy 8</text>
        </>
      ))}
      <g style={play('gv-log6', T, { opacity: 1 })}>
        <rect x="694" y="348" width="214" height="44" rx="10" fill="var(--accent)" fillOpacity="0.14" />
        <text x="704" y="366" fontSize="12" className="fill-foreground">“You’re nodding along,</text>
        <text x="704" y="382" fontSize="12" className="fill-foreground">so staying dark.”</text>
      </g>
    </g>
  );
  return { css, svg };
}
