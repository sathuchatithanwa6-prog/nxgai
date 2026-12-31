import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'nxgai — AI Website Builder',
  description: 'สร้างและแก้ไขเว็บไซต์ด้วย AI พร้อม Live Preview จาก nxgai',
  applicationName: 'nxgai',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="th"><body>{children}</body></html>;
}
