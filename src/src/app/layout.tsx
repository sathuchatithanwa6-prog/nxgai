import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'nxgai — AI Chat',
  description: 'คุย คิด และสร้างสรรค์ไปกับ nxgai',
  applicationName: 'nxgai',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="th"><body>{children}</body></html>;
}
