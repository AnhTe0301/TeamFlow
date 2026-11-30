// [Thành viên 3] Hiện trả dữ liệu mẫu. Tính thật theo SPEC 2.8 (dùng weekStartVN trong src/lib/time.js).
import { stats } from '@/data/mockData';

export async function getStats(projectId) {
  return stats;
}
