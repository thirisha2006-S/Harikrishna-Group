import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AuthProvider } from '@/context/AuthContext';
import { StoreProvider } from '@/context/StoreContext';
import { ToastProvider } from '@/context/ToastContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { DoctorFab } from '@/components/DoctorFab';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { BottomNav } from '@/components/BottomNav';

export const metadata: Metadata = {
  title: 'Harikrishna Group | Poultry & Hen Care Marketplace',
  description:
    'Buy poultry medicines, hen care products, layer & broiler feed, vaccines and equipment for your flock.',
  manifest: '/manifest.webmanifest',
  applicationName: 'HKG Poultry',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'HKG Poultry',
  },
  icons: {
    icon: [
      { url: '/favicon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/favicon-16.png', sizes: '16x16', type: 'image/png' },
      { url: '/icon.svg', type: 'image/svg+xml' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
};

export const viewport: Viewport = {
  themeColor: '#14532d',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans">
        <AuthProvider>
          <StoreProvider>
            <ToastProvider>
              <LanguageProvider>
                <div className="flex min-h-screen flex-col">
                  <Header />
                  <main className="flex-1 pb-16 md:pb-0">{children}</main>
                  <Footer />
                  <BottomNav />
                  <DoctorFab />
                </div>
              </LanguageProvider>
            </ToastProvider>
          </StoreProvider>
        </AuthProvider>
      </body>
    </html>
  );
}