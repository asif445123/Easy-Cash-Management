"use client";

export interface ReadingFilters {
  date: string;
  reading: string;
  note: string;
}

export const emptyReadingFilters: ReadingFilters = { date: "", reading: "", note: "" };

export function matchesReadingFilters(
  item: { date: string; reading: number; note?: string },
  filters: ReadingFilters
) {
  return (!filters.date || item.date.slice(0, 10) === filters.date)
    && (!filters.reading.trim() || String(item.reading).includes(filters.reading.trim()))
    && (!filters.note.trim() || (item.note || "").toLowerCase().includes(filters.note.trim().toLowerCase()));
}

export default function ReadingSearch({
  filters, onChange, showNote = false,
}: {
  filters: ReadingFilters;
  onChange: (filters: ReadingFilters) => void;
  showNote?: boolean;
}) {
  return (
    <section aria-label="Search readings" className="bg-white rounded-2xl border border-ink/10 p-6 mb-6">
      <h2 className="font-semibold text-ink mb-1">Search readings</h2>
      <p className="text-sm text-ink/50 mb-3">Filter saved readings by date, reading, or both.</p>
      <div className={`grid gap-4 ${showNote ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
        <label className="block text-sm font-medium text-ink/80">
          Date
          <input type="date" value={filters.date} onChange={(e) => onChange({ ...filters, date: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-lg border border-ink/15 text-sm focus:outline-none focus:ring-2 focus:ring-primary/25" />
        </label>
        <label className="block text-sm font-medium text-ink/80">
          Reading
          <input type="text" inputMode="numeric" placeholder="Search reading" value={filters.reading} onChange={(e) => onChange({ ...filters, reading: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-lg border border-ink/15 text-sm focus:outline-none focus:ring-2 focus:ring-primary/25" />
        </label>
        {showNote && (
          <label className="block text-sm font-medium text-ink/80">
            Note (optional)
            <input type="text" placeholder="Search note" value={filters.note} onChange={(e) => onChange({ ...filters, note: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-lg border border-ink/15 text-sm focus:outline-none focus:ring-2 focus:ring-primary/25" />
          </label>
        )}
      </div>
      {(filters.date || filters.reading || filters.note) && (
        <button type="button" onClick={() => onChange({ ...emptyReadingFilters })} className="mt-4 text-sm font-medium text-primary hover:underline">Clear search</button>
      )}
    </section>
  );
}
