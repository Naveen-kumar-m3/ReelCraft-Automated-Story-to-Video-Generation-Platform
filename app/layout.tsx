import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Story to Film — AI Video Generator',
  description: 'Transform any story into a cinematic video using AI',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
