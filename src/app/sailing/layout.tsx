import type { Metadata } from 'next';
import type { ReactNode } from 'react';

const title = 'Jason Dank — Sailing résumé';
const description =
  'Won Figawi 2026 aboard Fawn Liebowitz. Racing, instructing and club sailing since 2012, from Long Island to Marblehead.';

// The page itself is a client component, so its title and link preview live
// here. The preview picture is opengraph-image.jpg beside this file.
export const metadata: Metadata = {
  title,
  description,
  openGraph: { type: 'website', locale: 'en_US', url: '/sailing/', siteName: 'Jason Dank', title, description },
  twitter: { card: 'summary_large_image', title, description },
};

export default function SailingLayout({ children }: { children: ReactNode }) {
  return children;
}
