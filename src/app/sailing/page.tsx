'use client';

import { motion } from 'framer-motion';
import Link from 'next/link';
import { Download, ExternalLink, Trophy } from 'lucide-react';
import Burgee, { burgeeLabel, type BurgeeKey } from '@/components/Burgee';
import { certifications, clubs, highlights, racing, type ClubEntry, type RaceEntry } from '@/data/sailing';
import { CollapsePanel, ExpandOverlay, useDisclosure } from '@/components/mobile/Disclosure';
import RaceScene from '@/components/regatta/RaceScene';
import LatitudeRuler, { type RulerSection } from '@/components/LatitudeRuler';
import ScrambleText from '@/components/ScrambleText';
import SailedMap from '@/components/SailedMap';
import HarborConditions from '@/components/HarborConditions';

// Every burgee shown on the page, clubs first, in the order they appear.
const allFlags: BurgeeKey[] = Array.from(
  new Set<BurgeeKey>([
    ...clubs.map((club) => club.flag),
    ...racing.flatMap((entry) => entry.flags),
  ]),
);


// The sailing page's sections for the latitude ruler, numbered as their headings are.
const SAILING_SECTIONS: RulerSection[] = [
  { id: 'conditions', name: 'right now' },
  { id: 'where-sailed', name: "where I've sailed" },
  { id: 'certifications', name: 'certifications', mark: '00' },
  { id: 'racing', name: 'racing', mark: '01' },
  { id: 'clubs', name: 'clubs', mark: '02' },
];

export default function SailingPage() {
  return (
    <main id="main" data-scene="sundown" className="min-h-screen">
      <LatitudeRuler sections={SAILING_SECTIONS} />
      <section className="relative overflow-hidden border-b border-border">
        <RaceScene
          scene="mat"
          label="A 3D fleet of MAT 1070 sportboats surfing downwind toward you under glowing spinnakers, the sun setting over Marblehead's harbor and lighthouse behind them."
          className="h-[min(88svh,820px)] min-h-[520px]"
        >
          <div className="mx-auto flex h-full max-w-6xl flex-col justify-end px-5 pb-10 sm:px-8 sm:pb-14">
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="sd-glow-text mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs uppercase tracking-[0.15em] text-foreground/85"
            >
              <span>Boston, MA</span>
              <span>/</span>
              <span>US Sailing: Small Boat Instructor Level 1</span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.05 }}
              className="sd-glow-text font-display text-huge font-extrabold"
            >
              Jason Dank
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="sd-glow-text font-display text-huge font-medium italic text-accent"
            >
              sailing résumé.
            </motion.p>
          </div>
        </RaceScene>

        <div className="relative mx-auto max-w-6xl px-5 pb-16 pt-8 sm:px-8 sm:pb-20 sm:pt-10">
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="max-w-2xl text-lg leading-relaxed text-muted"
          >
            Racing, instructing, and club sailing since 2012 — President and
            Captain of the Wentworth Sailing Team through 2026, racing dinghies
            and keelboats around Boston Harbor and Marblehead.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="mt-10 grid gap-px overflow-hidden rounded-md border border-border sm:grid-cols-3"
          >
            {highlights.map((item) => (
              <div key={item.label} className="flex items-start gap-3 bg-card px-5 py-4">
                <Trophy className="mt-0.5 h-4 w-4 flex-shrink-0 text-accent" aria-hidden />
                <div>
                  <p className="text-sm font-bold leading-snug">{item.label}</p>
                  <p className="mt-0.5 text-xs uppercase tracking-[0.1em] text-muted">
                    {item.detail}
                  </p>
                </div>
              </div>
            ))}
          </motion.div>

          <Link
            href="/sailing/resume"
            className="press mt-6 inline-flex items-center gap-2 rounded-md border border-foreground px-4 py-2 text-sm font-medium transition-colors hover:bg-foreground hover:text-background"
          >
            <Download className="h-4 w-4" aria-hidden />
            Sailing résumé (PDF)
          </Link>
        </div>

        {/* Horizon line — a bit of water under the masthead. */}
        <svg
          aria-hidden
          viewBox="0 0 1200 40"
          preserveAspectRatio="none"
          className="relative block h-8 w-full text-border"
        >
          <path
            d="M0 26 Q 75 14 150 26 T 300 26 T 450 26 T 600 26 T 750 26 T 900 26 T 1050 26 T 1200 26"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          />
          <path
            d="M0 34 Q 75 24 150 34 T 300 34 T 450 34 T 600 34 T 750 34 T 900 34 T 1050 34 T 1200 34"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            opacity="0.5"
          />
        </svg>
      </section>

      <section id="conditions" className="border-b border-border py-12 sm:py-16" aria-labelledby="conditions-heading">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <HarborConditions />
        </div>
      </section>

      <section id="where-sailed" className="border-b border-border py-12 sm:py-16" aria-labelledby="map-heading">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
            <h2 id="map-heading" className="font-display text-xl font-extrabold sm:text-2xl">
              <ScrambleText text="Where I've sailed" />
            </h2>
            <p className="text-xs uppercase tracking-[0.12em] text-muted">
              Florida to Marblehead · plotted from my Navionics log
            </p>
          </div>
          <SailedMap />
        </div>
      </section>

      <section id="certifications" className="border-b border-border py-16">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <div className="mb-10 flex flex-wrap items-baseline gap-x-4 gap-y-1 border-b border-border pb-4">
            <span className="text-sm text-muted">§00</span>
            <h2 className="font-display text-display font-extrabold max-sm:text-[1.6rem]">
              <ScrambleText text="Certifications" />
            </h2>
          </div>
          <div className="flex gap-3">
            <span className="mt-2.5 h-1 w-1 flex-shrink-0 rounded-full bg-muted" />
            <p className="text-muted">
              <span className="font-medium text-foreground">{certifications[0].name}</span>
              {' '}— {certifications[0].detail}.
            </p>
          </div>
        </div>
      </section>

      <section id="racing" className="border-b border-border py-16">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <div className="mb-10 flex flex-wrap items-baseline gap-x-4 gap-y-1 border-b border-border pb-4">
            <span className="text-sm text-muted">§01</span>
            <h2 className="font-display text-display font-extrabold max-sm:text-[1.6rem]">
              <ScrambleText text="Racing" />
            </h2>
          </div>

          <div className="divide-y divide-border">
            {racing.map((entry, index) => (
              <RaceRow key={entry.id} entry={entry} index={index} />
            ))}
          </div>
        </div>
      </section>

      <section id="clubs" className="py-16">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <RaceScene
            scene="fj"
            label="A 3D fleet of college FJ dinghies running wing on wing down the Charles River at sunset, big sail numbers on their sails, with a Boston skyline behind."
            className="mb-10 h-[300px] rounded-xl border border-border sm:h-[420px]"
          >
            <p className="sd-glow-text absolute bottom-5 left-6 text-xs uppercase tracking-[0.15em] text-foreground/90 sm:bottom-7 sm:left-8">
              FJs on the Charles · Wentworth Sailing
            </p>
          </RaceScene>

          <div className="mb-6 flex flex-wrap items-baseline gap-x-4 gap-y-1 border-b border-border pb-4">
            <span className="text-sm text-muted">§02</span>
            <h2 className="font-display text-display font-extrabold max-sm:text-[1.6rem]">
              <ScrambleText text="Clubs" />
            </h2>
          </div>

          {/* Burgee key — every club and fleet flown across the page. */}
          <div className="mb-10 grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
            {allFlags.map((flag) => (
              <span key={flag} className="flex items-center gap-2 text-xs text-muted">
                <Burgee name={flag} />
                {burgeeLabel(flag)}
              </span>
            ))}
          </div>

          <div className="divide-y divide-border">
            {clubs.map((club, index) => (
              <ClubRow key={club.id} club={club} index={index} />
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}

/** One boat. Burgees, venue and result stay visible; the bullets collapse on phones. */
function RaceRow({ entry, index }: { entry: RaceEntry; index: number }) {
  const { open, toggle, panelId } = useDisclosure(false);
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: Math.min(index * 0.05, 0.3) }}
      viewport={{ once: true }}
      className="relative grid py-7 sm:grid-cols-12 sm:gap-8"
    >
      <div className="pr-12 sm:col-span-4 sm:pr-0">
        <div className="mb-2 flex items-center gap-1.5">
          {entry.flags.map((flag) => (
            <Burgee key={flag} name={flag} className="h-8 w-12" />
          ))}
        </div>
        <h3 className="font-display font-bold leading-snug">{entry.boat}</h3>
        <p className="mt-1 text-sm text-muted">{entry.venue}</p>
        {entry.period && (
          <p className="mt-2 text-xs uppercase tracking-[0.1em] text-muted">{entry.period}</p>
        )}
        {entry.result && (
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-foreground bg-accent px-2.5 py-1 text-xs font-medium text-accent-ink">
            <Trophy className="h-3 w-3" />
            {entry.result}
          </p>
        )}
      </div>
      <CollapsePanel open={open} id={panelId} className="sm:col-span-8">
        <ul className="space-y-2.5 pt-4 sm:pt-0">
          {entry.bullets.map((bullet, i) => (
            <li key={i} className="flex gap-3 text-muted">
              <span className="mt-2.5 h-1 w-1 flex-shrink-0 rounded-full bg-muted" />
              <span>{bullet}</span>
            </li>
          ))}
        </ul>
      </CollapsePanel>

      <ExpandOverlay open={open} onToggle={toggle} controls={panelId} label={entry.boat} />
    </motion.div>
  );
}

/** One club. Burgee, years and links stay visible; the bullets and fleet collapse on phones. */
function ClubRow({ club, index }: { club: ClubEntry; index: number }) {
  const { open, toggle, panelId } = useDisclosure(false);
  return (
    <motion.div
      id={`club-${club.id}`}
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: Math.min(index * 0.05, 0.3) }}
      viewport={{ once: true }}
      className="relative grid py-7 sm:grid-cols-12 sm:gap-8"
    >
      <div className="pr-12 sm:col-span-4 sm:pr-0">
        <div className="mb-2">
          <Burgee name={club.flag} className="h-9 w-[54px]" />
        </div>
        <h3 className="font-display font-bold leading-snug">{club.name}</h3>
        <p className="mt-1 text-muted">{club.location}</p>
        <p className="mt-3 text-xs uppercase tracking-[0.1em] text-muted">{club.period}</p>
        {club.link && (
          <a
            href={club.link.href}
            target="_blank"
            rel="noopener noreferrer"
            className="relative z-[1] mt-3 inline-flex items-center gap-1.5 text-xs font-medium underline decoration-border underline-offset-4 hover:decoration-foreground"
          >
            {club.link.label}
            <ExternalLink className="h-3 w-3" />
          </a>
        )}
      </div>
      <CollapsePanel open={open} id={panelId} className="sm:col-span-8">
        <ul className="space-y-2.5 pt-4 sm:pt-0">
          {club.bullets.map((bullet, i) => (
            <li key={i} className="flex gap-3 text-muted">
              <span className="mt-2.5 h-1 w-1 flex-shrink-0 rounded-full bg-muted" />
              <span>{bullet}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex flex-wrap gap-1.5">
          {(club.boats ? club.boats.split(' / ') : []).map((boat) => (
            <span
              key={boat}
              className="rounded border border-border px-1.5 py-0.5 text-xs text-muted"
            >
              {boat}
            </span>
          ))}
        </div>
      </CollapsePanel>

      <ExpandOverlay open={open} onToggle={toggle} controls={panelId} label={club.name} />
    </motion.div>
  );
}
