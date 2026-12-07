import type { Metadata } from 'next';
import '@fontsource-variable/plus-jakarta-sans';
import './globals.css';
export const metadata: Metadata = { title: 'Learningshala · Your growth, rewarded', description: 'Counsellor performance, incentives and achievements.' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
