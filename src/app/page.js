// [Tech Lead] Trang chủ: chuyển thẳng tới đăng nhập.
import { redirect } from 'next/navigation';

export default function Home() {
  redirect('/login');
}
