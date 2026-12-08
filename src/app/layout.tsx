import type { Metadata, Viewport } from 'next';
import { Bricolage_Grotesque, Fraunces, Plus_Jakarta_Sans } from 'next/font/google';
import { ThemeScript } from '@/components/theme-script';
import './globals.css';

const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-jakarta', display: 'swap' });
const bricolage = Bricolage_Grotesque({ subsets: ['latin'], variable: '--font-bricolage', display: 'swap' });
const fraunces = Fraunces({ subsets: ['latin'], variable: '--font-fraunces', display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'School Clinic', template: '%s · School Clinic' },
  description: 'School health records, visits, pharmacy and laboratory.',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: '#0a1120' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // "dark" is the default; ThemeScript applies the saved choice before the first paint
    <html lang="en" className={`dark ${jakarta.variable} ${bricolage.variable} ${fraunces.variable}`} suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body>{children}</body>
    </html>
  );
}
