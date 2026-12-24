import type { CSSProperties } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import ProjectAnimation from '@/components/animations';
import ProjectSteps from '@/components/ProjectSteps';
import type { Project } from '@/data/projects';
import IconPicker from './IconPicker';
import Mark from './Mark';

// Groove's case study has its own layout, in the app's colors, light or dark site.
// The words and numbers still come from src/data/projects.ts.

const PALETTE = {
  colorScheme: 'dark',
  '--background': '#0b080f',
  '--foreground': '#ffffff',
  '--muted': '#ada5b8',
  '--border': '#2b2433',
  '--card': '#17131c',
  '--accent': '#ff5c9e',
} as CSSProperties;

const GRADIENT = 'linear-gradient(135deg, #f24f45, #e5358f 50%, #9b4dff)';

const STEPS = [
  {
    title: 'It feels you move',
    text: 'Your AirPods already know when your head moves. Groove listens for a rhythm in it: a nod, a sway, a bob. Sitting still never counts against a song.',
    src: '/projects/groove/movement.webp',
    alt: 'The live movement view: movement says 98% into it, with bars for each moment in rhythm, and the AI’s take on the song: energy 8, hype, dance',
  },
  {
    title: 'It picks what’s next',
    text: 'Press play once and the AI DJ takes it from there. Love a song and it stays close. Skip one and it changes direction.',
    src: '/projects/groove/home.webp',
    alt: 'The home screen: a start button, moods for Chill, Focus, Hype and Surprise, recent songs, mixes made from your movement, and your week',
  },
  {
    title: 'It takes requests',
    text: 'Type “less rap”, or ask Siri out loud. The DJ works out what you mean, answers, and lines it up.',
    src: '/projects/groove/up-next.webp',
    alt: 'Up next: a box to tell the DJ what you want, its reply, the next song with the reason it was picked, and more ideas below',
  },
];

const INSIGHTS = [
  [
    { src: '/projects/groove/groove-print.webp', width: 846, height: 863, alt: 'My groove print: a ring of lines drawn from 5,446 readings of how I move, 116 minutes of them on the beat, at 26 nods a minute' },
    { src: '/projects/groove/mind.webp', width: 846, height: 756, alt: 'Reading your mind, live: a line climbing from “no idea” to “love it”, 97% sure, with its mind made up five seconds in' },
  ],
  [
    { src: '/projects/groove/universe.webp', width: 846, height: 980, alt: 'My music universe: 1,750 songs placed from calm to wild and dark to bright, with the ones I’ve played in pink' },
    { src: '/projects/groove/tells.webp', width: 846, height: 580, alt: 'What gives me away: total time grooving matters most, then my biggest moments, staying on the beat, and long unbroken grooves' },
  ],
];

/** Titles for the write-up's paragraphs, in the order they appear in projects.ts. */
const DETAILS = ['Finding the rhythm', 'Learning what you like', 'The AI DJ', 'Talking to it', 'Everything else'];

export default function GroovePage({ project, prev, next, position }: { project: Project; prev: Project; next: Project; position: string }) {
  const [name, subtitle] = project.title.split(' — ');
  return (
    <main id="main" style={PALETTE} className="min-h-screen overflow-x-clip bg-background text-foreground">
      <section className="relative overflow-hidden border-b border-border">
        <div className="mx-auto max-w-6xl px-5 pt-12 sm:px-8 sm:pt-16">
          <div className="relative z-10 flex items-center justify-between gap-4">
            <p className="text-xs uppercase tracking-[0.15em] text-muted">
              <Link href="/#projects" className="underline decoration-border underline-offset-4 hover:text-foreground">
                Projects
              </Link>{' '}
              / {project.year} · {position}
            </p>
            <ProjectSteps prev={prev} next={next} />
          </div>

          <div className="grid items-center gap-14 pt-12 lg:grid-cols-2 lg:gap-8 lg:pt-4">
            <div className="relative z-10 lg:pb-20">
              <Image
                src="/projects/groove/icons/classic.webp"
                width={480}
                height={480}
                alt=""
                priority
                className="h-20 w-20 rounded-[22.5%] sm:h-24 sm:w-24"
              />
              <h1 className="mt-7 font-display text-huge font-extrabold">{name}</h1>
              <p className="mt-4 max-w-md font-display text-xl font-bold leading-snug sm:text-2xl">{subtitle}</p>
              <p className="mt-5 max-w-md leading-relaxed text-muted">
                Put your AirPods in, press play and just listen. How you move to this song decides the next one.
              </p>
            </div>
            <div className="relative mx-auto w-[17rem] pb-14 sm:w-[20rem] sm:pb-16">
              <Rings />
              <Phone
                src="/projects/groove/player.webp"
                alt="Groove’s player: a song playing with the live readout at 97% into it, thumbs up, and the DJ’s next pick waiting at the bottom"
                priority
                className="relative"
              />
            </div>
          </div>
        </div>
      </section>

      <section className="border-b border-border">
        <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
          {project.why && (
            <figure className="m-0 max-w-4xl">
              <blockquote className="font-display text-2xl font-bold leading-snug sm:text-4xl sm:leading-tight">“{project.why}”</blockquote>
              <figcaption className="mt-5 text-sm text-muted">Why I built it</figcaption>
            </figure>
          )}
          {project.results && (
            <dl className="mt-14 grid gap-10 sm:grid-cols-3 sm:gap-8">
              {project.results.map((result) => (
                <div key={result.label} className="flex flex-col-reverse justify-end">
                  <dt className="mt-2 max-w-[17rem] text-sm leading-relaxed text-muted">{result.label}</dt>
                  <dd className="m-0 w-fit bg-clip-text font-display text-6xl font-extrabold text-transparent" style={{ backgroundImage: GRADIENT }}>
                    {result.value}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </section>

      <section className="border-b border-border" aria-labelledby="how">
        <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
          <h2 id="how" className="font-display text-display font-extrabold">You listen. It learns.</h2>
          <ol className="no-scrollbar -mx-5 mt-12 flex list-none snap-x snap-mandatory scroll-px-5 gap-7 overflow-x-auto px-5 pb-2 sm:-mx-8 sm:scroll-px-8 sm:px-8 lg:mx-0 lg:grid lg:grid-cols-3 lg:gap-12 lg:overflow-visible lg:px-0">
            {STEPS.map((step) => (
              <li key={step.title} className="flex w-[min(17rem,76vw)] shrink-0 snap-start flex-col lg:w-auto">
                <h3 className="font-display text-xl font-bold">{step.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-muted">{step.text}</p>
                <div className="mt-auto pt-8">
                  <Phone src={step.src} alt={step.alt} />
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <ProjectAnimation id={project.id} />

      <section className="border-b border-border" aria-labelledby="insights">
        <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
          <h2 id="insights" className="max-w-3xl font-display text-display font-extrabold">Then it shows you what it sees.</h2>
          <p className="mt-5 max-w-2xl leading-relaxed text-muted">
            Insights is where the nerdy stuff lives. This is my own data, straight from my phone.
          </p>
          <div className="mt-12 grid gap-5 md:grid-cols-2">
            {INSIGHTS.map((column) => (
              <div key={column[0].src} className="space-y-5">
                {column.map((card) => (
                  <Image key={card.src} {...card} alt={card.alt} className="block h-auto w-full" />
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-b border-border" aria-labelledby="icons">
        <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
          <h2 id="icons" className="font-display text-display font-extrabold">Pick your Groove.</h2>
          <p className="mb-14 mt-5 max-w-2xl leading-relaxed text-muted">
            The logo is a bass clef wearing headphones, because the bass is the part that makes you nod. It comes in ten styles you can
            switch between in the app. Try them here.
          </p>
          <IconPicker />
        </div>
      </section>

      <section aria-labelledby="details">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <h2 id="details" className="font-display text-display font-extrabold">Under the hood</h2>
            <p className="mt-6 text-sm leading-relaxed text-muted">{project.technologies.join(', ')}</p>
            <Mark className="mt-10 hidden h-auto w-24 text-accent lg:block" />
          </div>
          <div className="border-t border-border lg:col-span-8">
            {project.description.map((text, i) => (
              <details key={DETAILS[i]} className="group border-b border-border" open={i === 0}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 font-display text-lg font-bold [&::-webkit-details-marker]:hidden">
                  {DETAILS[i]}
                  <Plus className="h-5 w-5 shrink-0 text-accent transition-transform group-open:rotate-45" />
                </summary>
                <p className="pb-6 leading-relaxed text-muted">{text}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}

/** The layered record from the app icon, leaning the same way. */
function Rings() {
  const rings = [
    { size: 62, x: 14, y: 14, colors: '#6a1fc4, #3c14a0' },
    { size: 50, x: 7, y: 7, colors: '#c92f96, #6a22cc' },
    { size: 38, x: 0, y: 0, colors: '#f0504f, #c42a9c' },
  ];
  return (
    <div aria-hidden="true" className="absolute left-1/2 top-[46%] h-0 w-0 text-[8px] sm:text-[12px]">
      {rings.map((r) => (
        <div
          key={r.size}
          className="absolute rounded-full shadow-[0_1.5em_4em_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.22)]"
          style={{
            width: `${r.size}em`,
            height: `${r.size}em`,
            left: `${r.x / 4 - r.size / 2}em`,
            top: `${r.y / 4 - r.size / 2}em`,
            background: `linear-gradient(135deg, ${r.colors})`,
          }}
        />
      ))}
    </div>
  );
}

function Phone({ src, alt, priority, className = '' }: { src: string; alt: string; priority?: boolean; className?: string }) {
  return (
    <div className={`overflow-hidden rounded-[2.6rem] border-[7px] border-[#050505] bg-[#050505] shadow-[0_30px_70px_-20px_rgba(0,0,0,0.8)] ring-1 ring-white/20 ${className}`}>
      <Image src={src} width={720} height={1565} alt={alt} priority={priority} className="block h-auto w-full rounded-[2.1rem]" />
    </div>
  );
}
