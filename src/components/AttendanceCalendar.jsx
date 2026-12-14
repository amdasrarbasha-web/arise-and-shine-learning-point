import React, { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function AttendanceCalendar({ history = [], onDayClick = null }) {
  const [viewDate, setViewDate] = useState(() => new Date());
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  // Map YYYY-MM-DD -> status
  const statusMap = {};
  (history || []).forEach((item) => {
    if (item?.date) {
      statusMap[item.date] = item.status;
    }
  });

  const cells = [];
  for (let i = 0; i < firstDayOfMonth; i++) {
    cells.push(null);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const mm = String(month + 1).padStart(2, '0');
    const dd = String(d).padStart(2, '0');
    const dateStr = `${year}-${mm}-${dd}`;
    cells.push({ day: d, dateStr, status: statusMap[dateStr] || null });
  }

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-white/5 border border-white/10 space-y-4">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setViewDate(new Date(year, month - 1, 1))}
          className="p-2 rounded-xl bg-white/5 hover:bg-white/15 text-neutral-300 transition cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <h3 className="text-sm font-extrabold text-white tracking-wide font-heading">
          {monthNames[month]} {year}
        </h3>
        <button
          type="button"
          onClick={() => setViewDate(new Date(year, month + 1, 1))}
          className="p-2 rounded-xl bg-white/5 hover:bg-white/15 text-neutral-300 transition cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Day Headers */}
      <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] font-bold uppercase tracking-wider text-neutral-400">
        {dayLabels.map((lbl) => (
          <div key={lbl} className="py-1">{lbl}</div>
        ))}
      </div>

      {/* Days Grid */}
      <div className="grid grid-cols-7 gap-1.5">
        {cells.map((cell, idx) => {
          if (!cell) return <div key={`empty-${idx}`} className="h-9 sm:h-10" />;

          let styleClass = 'bg-white/5 text-neutral-400 border-white/10 hover:bg-white/10';
          if (cell.status === 'Present') {
            styleClass = 'bg-emerald-500/25 text-emerald-300 border-emerald-500/60 font-black shadow-[0_0_12px_rgba(16,185,129,0.2)]';
          } else if (cell.status === 'Absent') {
            styleClass = 'bg-rose-500/30 text-rose-200 border-rose-500/70 font-black shadow-[0_0_12px_rgba(244,63,94,0.25)]';
          } else if (cell.status === 'Late' || cell.status === 'Leave') {
            styleClass = 'bg-amber-500/25 text-amber-300 border-amber-500/60 font-bold';
          }

          return (
            <button
              key={cell.dateStr}
              type="button"
              onClick={() => onDayClick && onDayClick(cell.dateStr, cell.status)}
              title={cell.status ? `${cell.dateStr}: ${cell.status}` : cell.dateStr}
              className={`h-9 sm:h-10 rounded-xl border text-xs flex flex-col items-center justify-center transition ${styleClass} ${
                onDayClick ? 'cursor-pointer active:scale-95' : 'cursor-default'
              }`}
            >
              <span>{cell.day}</span>
            </button>
          );
        })}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-center gap-4 pt-2 border-t border-white/10 text-[11px] text-neutral-300">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-emerald-500"></span>
          <span>Present</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-rose-500"></span>
          <span>Absent</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-amber-500"></span>
          <span>Late / Leave</span>
        </span>
      </div>
    </div>
  );
}
