import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/lib/auth/AuthContext';

export const metadata: Metadata = {
  title: {
    default: 'UP Web Tech | Business Workspace',
    template: '%s | UP Web Tech',
  },
  description:
    'The UP Web Tech workspace for client relationships, projects, delivery teams, tasks, invoices and business operations.',
  applicationName: 'UP Web Tech',
  icons: {
    icon: '/logo.jpg',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen font-sans antialiased">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
