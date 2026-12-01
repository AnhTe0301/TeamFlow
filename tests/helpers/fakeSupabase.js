// [Thành viên 3] Supabase GIẢ chạy trong bộ nhớ, chỉ đủ dùng cho test API.
// Hỗ trợ: from(t).select(cols).eq(c, v)...maybeSingle()/single()/await
//         from(t).insert(row).select().single()/await
//         from(t).update(changes).eq(...).select().maybeSingle()/await
//         from(t).delete().eq(...)
//         auth.getUser(token)  — token có dạng 'token-<userId>'
// Lỗi giống Postgres: 23505 (trùng unique), 22P02 (uuid sai dạng).
import { randomUUID } from 'node:crypto';

const UNIQUE = {
  projects: [['invite_code']],
  project_members: [['project_id', 'user_id']],
  users: [['email']],
};
const UUID_COLS = new Set(['id', 'project_id', 'user_id', 'task_id', 'owner_id', 'assignee_id', 'reviewer_id']);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function createFakeSupabase(seed = {}) {
  const db = {
    users: [], projects: [], project_members: [], tasks: [], task_updates: [], messages: [],
    ...structuredClone(seed),
  };
  // Cho test chèn lỗi: failNext.insert[table] = { code, message }
  const failNext = { insert: {} };

  class Query {
    constructor(table) {
      this.table = table;
      this.mode = 'select';
      this.filters = [];
      this.cols = '*';
    }
    select(cols = '*') { this.cols = cols; return this; }
    insert(row) { this.mode = 'insert'; this.payload = row; return this; }
    update(changes) { this.mode = 'update'; this.payload = changes; return this; }
    delete() { this.mode = 'delete'; return this; }
    eq(col, val) { this.filters.push([col, val]); return this; }
    gt(col, val) { this.gtFilters = [...(this.gtFilters ?? []), [col, val]]; return this; }
    limit(n) { this.limitN = n; return this; }
    range(from, to) { this.rangeAB = [from, to]; return this; }
    in(col, vals) { this.inFilters = [...(this.inFilters ?? []), [col, vals]]; return this; }
    order(col, { ascending = true } = {}) { this.orderBy = [col, ascending]; return this; }
    maybeSingle() { return this.exec('maybe'); }
    single() { return this.exec('single'); }
    then(resolve, reject) { return this.exec('many').then(resolve, reject); }

    match(row) {
      return this.filters.every(([c, v]) => row[c] === v) &&
        (this.inFilters ?? []).every(([c, vals]) => vals.includes(row[c])) &&
        (this.gtFilters ?? []).every(([c, v]) => row[c] > v);
    }

    shape(row) {
      const out = { ...row };
      // Nhúng quan hệ users(full_name, avatar_url) qua user_id
      if (/users\(/.test(this.cols)) {
        const u = db.users.find((x) => x.id === row.user_id);
        out.users = u ? { full_name: u.full_name, avatar_url: u.avatar_url ?? null } : null;
      }
      return out;
    }

    async exec(kind) {
      const rows = db[this.table];

      for (const [c, v] of this.filters) {
        if (UUID_COLS.has(c) && typeof v === 'string' && !UUID_RE.test(v)) {
          return { data: null, error: { code: '22P02', message: `invalid input syntax for type uuid: "${v}"` } };
        }
      }

      let result = [];
      if (this.mode === 'insert') {
        const injected = failNext.insert[this.table];
        if (injected) { delete failNext.insert[this.table]; return { data: null, error: injected }; }
        const list = Array.isArray(this.payload) ? this.payload : [this.payload];
        for (const r of list) {
          const row = { id: randomUUID(), created_at: new Date().toISOString(), ...r };
          for (const cols of UNIQUE[this.table] ?? []) {
            if (rows.some((x) => cols.every((c) => x[c] === row[c]))) {
              return { data: null, error: { code: '23505', message: 'duplicate key value' } };
            }
          }
          rows.push(row);
          result.push(row);
        }
      } else if (this.mode === 'update') {
        result = rows.filter((r) => this.match(r));
        result.forEach((r) => Object.assign(r, this.payload));
      } else if (this.mode === 'delete') {
        result = rows.filter((r) => this.match(r));
        db[this.table] = rows.filter((r) => !this.match(r));
      } else {
        result = rows.filter((r) => this.match(r));
      }

      if (this.orderBy) {
        const [col, asc] = this.orderBy;
        // Trùng giá trị thì dòng thêm sau coi như "sau" (giống created_at tăng dần)
        const idx = new Map(rows.map((r, i) => [r, i]));
        result = [...result].sort((a, b) => {
          const cmp = (a[col] < b[col] ? -1 : a[col] > b[col] ? 1 : 0) || idx.get(a) - idx.get(b);
          return asc ? cmp : -cmp;
        });
      }
      if (this.limitN !== undefined) result = result.slice(0, this.limitN);
      if (this.rangeAB) result = result.slice(this.rangeAB[0], this.rangeAB[1] + 1);
      const data = result.map((r) => this.shape(r));
      if (kind === 'many') return { data, error: null };
      if (kind === 'maybe') return { data: data[0] ?? null, error: null };
      if (data.length !== 1) return { data: null, error: { code: 'PGRST116', message: 'not single row' } };
      return { data: data[0], error: null };
    }
  }

  return {
    db,
    failNext,
    from: (table) => new Query(table),
    auth: {
      async getUser(token) {
        const id = String(token).replace(/^token-/, '');
        const u = db.users.find((x) => x.id === id);
        return u ? { data: { user: { id: u.id, email: u.email } }, error: null }
                 : { data: { user: null }, error: { message: 'invalid JWT' } };
      },
    },
  };
}

// Tạo request giả gửi tới route
export function apiRequest(method, { userId, body, rawBody } = {}) {
  const headers = { 'content-type': 'application/json' };
  if (userId) headers.authorization = `Bearer token-${userId}`;
  return new Request('http://localhost/api', {
    method,
    headers,
    body: rawBody ?? (body === undefined ? undefined : JSON.stringify(body)),
  });
}
