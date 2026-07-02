'use strict';

// ─── Zone definitions ──────────────────────────────────────────────────────
const ZONES = [
  { id: 'barcelona', tz: 'Europe/Madrid'   },
  { id: 'bogota',    tz: 'America/Bogota'  },
  { id: 'perth',     tz: 'Australia/Perth' },
];

// ─── Formatters (created once, reused every tick) ─────────────────────────
const fmtTime = (tz) => new Intl.DateTimeFormat('es-ES', {
  timeZone:  tz,
  hour:      '2-digit',
  minute:    '2-digit',
  second:    '2-digit',
  hour12:    false,
});

const fmtDate = (tz) => new Intl.DateTimeFormat('es-ES', {
  timeZone: tz,
  weekday:  'long',
  day:      'numeric',
  month:    'long',
});

const fmtDay = (tz) => new Intl.DateTimeFormat('es-ES', {
  timeZone: tz,
  year:     'numeric',
  month:    '2-digit',
  day:      '2-digit',
});

const fmtLocalTime = new Intl.DateTimeFormat('es-ES', {
  hour:   '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

// Build formatter maps
const timeFormatters = {};
const dateFormatters = {};
const dayFormatters  = {};

ZONES.forEach(({ id, tz }) => {
  timeFormatters[id] = fmtTime(tz);
  dateFormatters[id] = fmtDate(tz);
  dayFormatters[id]  = fmtDay(tz);
});

// ─── UTC offset helper ─────────────────────────────────────────────────────
function getUTCOffset(tz, date) {
  // Use Intl to get the local time parts in the target timezone
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone:     tz,
    year:         'numeric',
    month:        '2-digit',
    day:          '2-digit',
    hour:         '2-digit',
    minute:       '2-digit',
    second:       '2-digit',
    hour12:       false,
    timeZoneName: 'shortOffset',
  }).formatToParts(date);

  const tzName = parts.find(p => p.type === 'timeZoneName');
  if (tzName) {
    // e.g. "GMT+2" or "GMT-5"
    return tzName.value.replace('GMT', 'UTC');
  }

  // Fallback: manual calculation
  const utc = date.getTime() + date.getTimezoneOffset() * 60000;
  const local = new Date(new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hour12: false,
  }).format(date));
  const diff = Math.round((local - new Date(date.toISOString().slice(0, 19))) / 3600000);
  const sign = diff >= 0 ? '+' : '-';
  return `UTC${sign}${Math.abs(diff)}`;
}

// ─── Day comparison helper ─────────────────────────────────────────────────
function getDayDiff(tz, now) {
  const localDay = fmtDay(Intl.DateTimeFormat().resolvedOptions().timeZone).format(now);
  const zoneDay  = dayFormatters[Object.keys(dayFormatters).find(k =>
    ZONES.find(z => z.id === k && z.tz === tz)
  )];

  // Get local date string (YYYY-MM-DD)
  const toISO = (fmt, d) => {
    const p = fmt.formatToParts(d);
    const get = (t) => p.find(x => x.type === t)?.value ?? '00';
    return `${get('year')}-${get('month')}-${get('day')}`;
  };

  const localFmt = new Intl.DateTimeFormat('es-ES', {
    year: 'numeric', month: '2-digit', day: '2-digit',
  });

  const localDateStr = toISO(localFmt, now);
  const zoneDateStr  = toISO(new Intl.DateTimeFormat('es-ES', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
  }), now);

  if (localDateStr === zoneDateStr) return 0;
  return zoneDateStr > localDateStr ? 1 : -1;
}

// ─── DOM cache ─────────────────────────────────────────────────────────────
const els = {};
ZONES.forEach(({ id }) => {
  els[id] = {
    time:   document.getElementById(`time-${id}`),
    date:   document.getElementById(`date-${id}`),
    offset: document.getElementById(`offset-${id}`),
    badge:  document.getElementById(`badge-${id}`),
  };
});
const localTimeEl = document.getElementById('local-time');

// ─── Tick ──────────────────────────────────────────────────────────────────
function tick() {
  const now = new Date();

  // Local time footer
  localTimeEl.textContent = fmtLocalTime.format(now);

  ZONES.forEach(({ id, tz }) => {
    const el = els[id];

    // Time
    el.time.textContent = timeFormatters[id].format(now);

    // Date (capitalize first letter)
    const dateStr = dateFormatters[id].format(now);
    el.date.textContent = dateStr.charAt(0).toUpperCase() + dateStr.slice(1);

    // UTC offset
    el.offset.textContent = getUTCOffset(tz, now);

    // Day badge
    const diff = getDayDiff(tz, now);
    el.badge.className = 'day-badge';
    if (diff === 1) {
      el.badge.classList.add('tomorrow');
      el.badge.textContent = 'Mañana';
    } else if (diff === -1) {
      el.badge.classList.add('yesterday');
      el.badge.textContent = 'Ayer';
    } else {
      el.badge.textContent = '';
    }
  });
}

// ─── Init ──────────────────────────────────────────────────────────────────
tick();
setInterval(tick, 1000);

// ─── Service Worker registration ──────────────────────────────────────────
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js')
      .catch((err) => console.warn('SW registration failed:', err));
  });
}
