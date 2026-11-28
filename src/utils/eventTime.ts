import dayjs from 'dayjs';

// Event times are saved as the organizer's local clock time ("2026-10-25 08:00:00"),
// but the API labels them UTC on the way out ("2026-10-25T08:00:00+00:00"). Letting
// dayjs/Date honor that offset shifts the time by the phone's UTC offset (8am
// showing as 1am in Pacific time), so drop the offset and read the clock time as-is.
export const parseEventTime = (value: string) => dayjs(value.slice(0, 19));

/** "Sat, Nov 28" */
export const formatEventDate = (value: string) => parseEventTime(value).format('ddd, MMM D');

/** "8:30 AM", or "Noon" for 12:00 PM. */
export const formatEventClock = (value: string) => {
  const time = parseEventTime(value);
  return time.hour() === 12 && time.minute() === 0 ? 'Noon' : time.format('h:mm A');
};

/** "Noon – 6:00 PM", or just the start ("8:30 AM") when there's no end time. */
export const formatEventTimeRange = (start: string, end: string | null) =>
  end ? `${formatEventClock(start)} – ${formatEventClock(end)}` : formatEventClock(start);
