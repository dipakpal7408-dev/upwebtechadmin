import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/lib/auth/AuthContext';

export const metadata: Metadata = {
  title: {
    default: 'UP Web Tech | Websites, Apps & Creative Services',
    template: '%s | UP Web Tech',
  },
  description:
    'Request websites, mobile apps, YouTube thumbnails, banners, video editing and custom digital services. Track approved work in your UP Web Tech client workspace.',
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
