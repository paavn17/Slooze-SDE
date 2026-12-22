import type { Metadata } from 'next';
import './styles.css';

export const metadata: Metadata = {
  title: 'Slooze Kitchen | Team food ordering',
  description: 'Browse local kitchens and order lunch with your team.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
