// [Tech Lead] Root layout: Tailwind + Auth Provider + Language Provider (SPEC 8.1)
import './globals.css';
import { AuthProvider } from '@/lib/auth';
import { LanguageProvider } from '@/lib/i18n';
import TopBar from '@/components/TopBar';

export const metadata = { title: 'TeamFlow' };

export default function RootLayout({ children }) {
  return (
    <html lang="vi">
      <body className="min-h-screen bg-slate-50 text-slate-900">
        <AuthProvider>
          <LanguageProvider>
            <TopBar />
            <main className="mx-auto max-w-5xl p-4">{children}</main>
          </LanguageProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
