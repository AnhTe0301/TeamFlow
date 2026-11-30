// [Thành viên 3] Test SPEC 8.4: hai từ điển có cùng bộ khóa.
import { describe, it, expect } from 'vitest';
import vi from '../src/locales/vi.js';
import en from '../src/locales/en.js';

describe('Từ điển vi.js / en.js', () => {
  it('mọi khóa trong vi.js đều có trong en.js', () => {
    const missing = Object.keys(vi).filter((k) => !(k in en));
    expect(missing).toEqual([]);
  });

  it('mọi khóa trong en.js đều có trong vi.js', () => {
    const missing = Object.keys(en).filter((k) => !(k in vi));
    expect(missing).toEqual([]);
  });
});
