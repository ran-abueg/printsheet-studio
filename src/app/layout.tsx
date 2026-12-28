import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = {
  title: '3RS Studio | Your photo. Print-perfect.',
  description:
    'A little polish. The perfect size. Create print-ready ID photos with 3RS Emboss Printing Shop.',
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
