import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Appétito - Gestão e Delivery',
  description: 'O sistema de cardápio digital e gestão para o seu restaurante.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className="antialiased" style={{ fontFamily: "'Inter', 'Segoe UI', system-ui, -apple-system, sans-serif" }}>{children}</body>
    </html>
  );
}
