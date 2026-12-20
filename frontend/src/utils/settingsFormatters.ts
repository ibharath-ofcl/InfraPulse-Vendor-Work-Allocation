import { DistanceUnit, TimeFormatPreference, TimezonePreference } from '../context/ThemeContext';

/**
 * Formats a timestamp consistently across headers, telemetry bars, and settings previews
 * while avoiding 24:xx midnight artifacts via explicit h23/h12 hourCycle.
 */
export const formatSiteTimestamp = (
  dateInput: Date | string | number,
  timeFormat: TimeFormatPreference,
  timezone: TimezonePreference,
  locale = 'en-US'
): string => {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return 'Unavailable';

  const isUtc = timezone === 'UTC';
  const safeLocale = locale || 'en-US';
  if (safeLocale !== 'en-US' && !safeLocale.startsWith('en-')) {
    try {
      const formatted = new Intl.DateTimeFormat(safeLocale, {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: timeFormat === '24h' ? 'h23' : 'h12',
        timeZone: isUtc ? 'UTC' : undefined,
      }).format(date);
      return `${formatted}${isUtc ? ' UTC' : ''}`;
    } catch {
      // Fallback safely to en-US if host browser lacks ICU tables for a minority locale
    }
  }

  const day = String(isUtc ? date.getUTCDate() : date.getDate()).padStart(2, '0');
  const month = date.toLocaleString('en-US', {
    month: 'short',
    timeZone: isUtc ? 'UTC' : undefined,
  });
  const year = isUtc ? date.getUTCFullYear() : date.getFullYear();
  const time = date.toLocaleString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: timeFormat === '24h' ? 'h23' : 'h12',
    timeZone: isUtc ? 'UTC' : undefined,
  });
  return `${day}-${month}-${year} ${time}${isUtc ? ' UTC' : ''}`;
};

export const formatSiteTimeOnly = (
  dateInput: Date | string | number,
  timeFormat: TimeFormatPreference,
  timezone: TimezonePreference,
  locale = 'en-US'
): string => {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '--:--';

  const isUtc = timezone === 'UTC';
  const time = date.toLocaleString(locale || 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: timeFormat === '24h' ? 'h23' : 'h12',
    timeZone: isUtc ? 'UTC' : undefined,
  });
  return `${time}${isUtc ? ' UTC' : ''}`;
};

const KM_TO_MILES = 0.621371;
const METERS_TO_FEET = 3.28084;

export const formatDistanceFromKm = (km: number, unit: DistanceUnit): string => {
  if (!Number.isFinite(km)) return '0 km';
  if (unit === 'imperial') {
    const miles = km * KM_TO_MILES;
    return `${miles.toFixed(1)} mi`;
  }
  return `${km.toFixed(1)} km`;
};

export const formatRadiusFromMeters = (meters: number, unit: DistanceUnit): string => {
  if (!Number.isFinite(meters) || meters <= 0) return 'N/A';
  if (unit === 'imperial') {
    const feet = Math.round(meters * METERS_TO_FEET);
    return `${feet.toLocaleString('en-US')} ft`;
  }
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(2)} km`;
  }
  return `${Math.round(meters).toLocaleString('en-US')} m`;
};
