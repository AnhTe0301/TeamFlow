// [Thành viên 3] Hàm xác thực dùng chung — SPEC 4.1.
// Việc cần làm: đọc token "Authorization: Bearer ...", supabaseAdmin.auth.getUser(token),
// không có user → 401; nếu có project_id thì đọc role trong project_members, không có → 403.
export {};
