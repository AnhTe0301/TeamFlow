'use client';
// [Thành viên 2] Khung app theo bản mẫu: thanh trên cùng + thanh bên trái + nội dung.
//  - /login: chỉ thanh trên tối giản, nội dung ở giữa.
//  - Trang khác: sidebar cố định bên trái (máy tính) hoặc trượt ra từ nút ☰ (điện thoại).
// src/app/layout.js bọc toàn bộ app trong component này.
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { AppDataProvider } from './AppData';
import TopBar from './TopBar';
import Sidebar from './Sidebar';

export default function AppShell({ children }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  // Đổi trang thì đóng menu điện thoại
  useEffect(() => setMenuOpen(false), [pathname]);

  if (pathname === '/login' || pathname === '/') {
    return (
      <>
        <TopBar minimal />
        <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
      </>
    );
  }

  return (
    <AppDataProvider>
      <TopBar onOpenMenu={() => setMenuOpen(true)} />
      <div className="flex">
        {/* Máy tính */}
        <aside className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-72 shrink-0 border-r bg-chrome lg:block">
          <Sidebar />
        </aside>

        {/* Điện thoại / máy tính bảng */}
        {menuOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div className="absolute inset-0 bg-black/50" onClick={() => setMenuOpen(false)} />
            <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] border-r bg-chrome shadow-2xl">
              <Sidebar onNavigate={() => setMenuOpen(false)} />
            </aside>
          </div>
        )}

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </AppDataProvider>
  );
}
