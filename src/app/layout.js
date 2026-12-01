// [Tech Lead] Root layout: Tailwind + Auth Provider + Language Provider (SPEC 8.1)
// [ui/redesign] Khung app (thanh trên + sidebar) chuyển vào <AppShell> của Thành viên 2.
// Mặc định chế độ tối; đoạn script nhỏ đọc lựa chọn đã lưu TRƯỚC khi vẽ trang để không bị nháy màu.
import './globals.css';
import { AuthProvider } from '@/lib/auth';
import { LanguageProvider } from '@/lib/i18n';
import AppShell from '@/components/AppShell';

export const metadata = { title: 'TeamFlow' };

const themeScript = `try{if(localStorage.getItem('teamflow_theme')==='light')document.documentElement.classList.remove('dark')}catch(e){}`;

export default function RootLayout({ children }) {
  return (
    <html lang="vi" className="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen bg-bg font-sans text-fg antialiased">
        <AuthProvider>
          <LanguageProvider>
            <AppShell>{children}</AppShell>
          </LanguageProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
