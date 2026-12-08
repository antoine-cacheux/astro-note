import { formatDaysAgo, formatNoteDate } from '../src/domain/format';

const at = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m - 1, d, h, min).getTime();

describe('formatNoteDate', () => {
  it("affiche l'heure pour aujourd'hui, le jour sinon, l'année si différente", () => {
    const now = at(2026, 12, 8, 18);
    expect(formatNoteDate(at(2026, 12, 8, 9, 5), now)).toBe('09:05');
    expect(formatNoteDate(at(2026, 8, 3), now)).toBe('3 août');
    expect(formatNoteDate(at(2025, 2, 14), now)).toBe('14 févr. 2025');
  });
});

describe('formatDaysAgo', () => {
  it('compte en jours calendaires', () => {
    const now = at(2026, 12, 8, 0, 30);
    expect(formatDaysAgo(at(2026, 12, 8, 0, 1), now)).toBe("aujourd'hui");
    expect(formatDaysAgo(at(2026, 12, 7, 23, 50), now)).toBe('hier');
    expect(formatDaysAgo(at(2026, 11, 28), now)).toBe('il y a 10 jours');
  });
});
