import './globals.css';
import type { ReactNode } from 'react';

export const metadata = {
  title: 'Monolith Notes Web',
  description: 'Local-first vault client demo.'
};

const RootLayout = ({ children }: { children: ReactNode }) => (
  <html lang="en">
    <body>{children}</body>
  </html>
);

export default RootLayout;
