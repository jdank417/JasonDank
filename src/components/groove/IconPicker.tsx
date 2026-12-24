'use client';

import Image from 'next/image';
import { useState } from 'react';

const ICONS = [
  { id: 'classic', name: 'Classic', glow: '#dd2b87' },
  { id: 'midnight', name: 'Midnight', glow: '#6b4a86' },
  { id: 'sunset', name: 'Sunset', glow: '#ff6a2f' },
  { id: 'ocean', name: 'Ocean', glow: '#2b7fe0' },
  { id: 'lovestruck', name: 'Lovestruck', glow: '#ff4f7e' },
  { id: 'vinyl', name: 'Vinyl', glow: '#a62ec0' },
  { id: 'goldrecord', name: 'Gold Record', glow: '#d79a2b' },
  { id: 'neon', name: 'Neon', glow: '#5b6cff' },
  { id: 'pixel', name: 'Pixel', glow: '#c32bb0' },
  { id: 'disco', name: 'Disco', glow: '#d63aa0' },
];

/** The app's icon picker, on the page: tap one to see it full size. */
export default function IconPicker() {
  const [picked, setPicked] = useState(ICONS[0]);
  return (
    <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
      <div className="flex flex-col items-center">
        <div className="relative">
          <div
            aria-hidden="true"
            className="absolute -inset-10 rounded-full opacity-45 blur-3xl transition-colors duration-500"
            style={{ backgroundColor: picked.glow }}
          />
          <Image
            src={`/projects/groove/icons/${picked.id}.webp`}
            width={480}
            height={480}
            alt={`Groove's ${picked.name} app icon`}
            className="relative h-52 w-52 rounded-[22.5%] sm:h-64 sm:w-64"
          />
        </div>
        <p aria-live="polite" className="relative mt-6 font-display text-xl font-bold">
          {picked.name}
        </p>
      </div>
      <div className="grid grid-cols-5 gap-3 sm:gap-4">
        {ICONS.map((icon) => {
          const on = icon.id === picked.id;
          return (
            <button
              key={icon.id}
              type="button"
              aria-pressed={on}
              aria-label={icon.name}
              title={icon.name}
              onClick={() => setPicked(icon)}
              className={`press rounded-[26%] p-1 outline-offset-4 ring-2 transition-shadow ${on ? 'ring-accent' : 'ring-transparent hover:ring-border'}`}
            >
              <Image
                src={`/projects/groove/icons/${icon.id}.webp`}
                width={480}
                height={480}
                alt=""
                className="h-auto w-full rounded-[22.5%]"
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
