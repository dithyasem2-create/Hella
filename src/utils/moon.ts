/**
 * Astronomical full moon calculator based on Jean Meeus,
 * "Astronomical Algorithms" (2nd ed., Chapter 49: Phases of the Moon).
 *
 * Returns exact UTC Date instants (accurate to ~1 minute), which can then
 * be read in the user's local time zone via standard Date getters.
 */

const DEG_TO_RAD = Math.PI / 180;

function sinDeg(deg: number): number {
  return Math.sin(deg * DEG_TO_RAD);
}

/**
 * Approximate Delta-T (TT - UT1/UTC) in seconds using the Espenak & Meeus
 * polynomial fits. For 2017–2030, TT - UTC has remained close to 69.184 s
 * (no leap seconds added since Jan 2017).
 */
function estimateDeltaTSeconds(decimalYear: number): number {
  if (decimalYear >= 2017 && decimalYear <= 2030) {
    return 69.2;
  }
  if (decimalYear >= 2005 && decimalYear < 2017) {
    const t = decimalYear - 2000;
    return 62.92 + 0.32217 * t + 0.005589 * t * t;
  }
  if (decimalYear > 2030 && decimalYear <= 2050) {
    const t = decimalYear - 2000;
    return 62.92 + 0.32217 * t + 0.005589 * t * t;
  }
  if (decimalYear > 2050 && decimalYear <= 2150) {
    const u = (decimalYear - 1820) / 100;
    return -20 + 32 * u * u - 0.5628 * (2150 - decimalYear);
  }
  if (decimalYear >= 1986 && decimalYear < 2005) {
    const t = decimalYear - 2000;
    return (
      63.86 +
      0.3345 * t -
      0.060374 * t * t +
      0.0017275 * t ** 3 +
      0.000651814 * t ** 4 +
      0.00002373599 * t ** 5
    );
  }
  const u = (decimalYear - 1820) / 100;
  return -20 + 32 * u * u;
}

/**
 * Compute the UTC Date of the Full Moon for lunation index `n` (integer),
 * where Meeus phase parameter k = n + 0.5 (k = 0 is the Jan 2000 New Moon).
 */
export function computeFullMoonUtcByLunation(lunationIndex: number): Date {
  const k = lunationIndex + 0.5;
  const T = k / 1236.85;
  const T2 = T * T;
  const T3 = T2 * T;
  const T4 = T3 * T;

  // Mean phase of the Moon (Eq. 49.1)
  let jde =
    2451550.09766 +
    29.530588861 * k +
    0.00015437 * T2 -
    0.00000015 * T3 +
    0.00000000073 * T4;

  // Sun's mean anomaly (Eq. 49.4)
  const M = 2.5534 + 29.1053567 * k - 0.0000014 * T2 - 0.00000011 * T3;

  // Moon's mean anomaly (Eq. 49.5)
  const Mp =
    201.5643 +
    385.81693528 * k +
    0.0107582 * T2 +
    0.00001238 * T3 -
    0.000000058 * T4;

  // Moon's argument of latitude (Eq. 49.6)
  const F =
    160.7108 +
    390.67050284 * k -
    0.0016118 * T2 -
    0.00000227 * T3 +
    0.000000011 * T4;

  // Longitude of the ascending node of the lunar orbit (Eq. 49.7)
  const omega =
    124.7746 - 1.56375588 * k + 0.0020672 * T2 + 0.00000215 * T3;

  // Eccentricity of the Earth's orbit (Eq. 47.6)
  const E = 1 - 0.002516 * T - 0.0000074 * T2;
  const E2 = E * E;

  // Full Moon periodic corrections (Meeus Ch. 49, p. 351)
  jde +=
    -0.40614 * sinDeg(Mp) +
    0.17302 * E * sinDeg(M) +
    0.01614 * sinDeg(2 * Mp) +
    0.01043 * sinDeg(2 * F) +
    0.00734 * E * sinDeg(Mp - M) -
    0.00515 * E * sinDeg(Mp + M) +
    0.00209 * E2 * sinDeg(2 * M) -
    0.00111 * sinDeg(Mp - 2 * F) -
    0.00057 * sinDeg(Mp + 2 * F) +
    0.00056 * E * sinDeg(2 * Mp + M) -
    0.00042 * sinDeg(3 * Mp) +
    0.00042 * E * sinDeg(M + 2 * F) +
    0.00038 * E * sinDeg(M - 2 * F) -
    0.00024 * E * sinDeg(2 * Mp - M) -
    0.00017 * sinDeg(omega) -
    0.00007 * sinDeg(Mp + 2 * M) +
    0.00004 * sinDeg(2 * Mp - 2 * F) +
    0.00004 * sinDeg(3 * M) +
    0.00003 * sinDeg(Mp + M - 2 * F) +
    0.00003 * sinDeg(2 * Mp + 2 * F) -
    0.00003 * sinDeg(Mp + M + 2 * F) +
    0.00003 * sinDeg(Mp - M + 2 * F) -
    0.00002 * sinDeg(Mp - M - 2 * F) -
    0.00002 * sinDeg(3 * Mp + M) +
    0.00002 * sinDeg(4 * Mp);

  // Additional planetary corrections (Meeus Ch. 49, p. 351–352)
  const A1 = 299.77 + 0.107408 * k - 0.009173 * T2;
  const A2 = 251.88 + 0.016321 * k;
  const A3 = 251.83 + 26.651886 * k;
  const A4 = 349.42 + 36.412478 * k;
  const A5 = 84.66 + 18.206239 * k;
  const A6 = 141.74 + 53.303771 * k;
  const A7 = 207.14 + 2.453732 * k;
  const A8 = 154.84 + 7.30686 * k;
  const A9 = 34.52 + 27.261239 * k;
  const A10 = 207.19 + 0.121824 * k;
  const A11 = 291.34 + 1.844379 * k;
  const A12 = 161.72 + 24.198154 * k;
  const A13 = 239.56 + 25.513099 * k;
  const A14 = 331.55 + 3.592518 * k;

  jde +=
    0.000325 * sinDeg(A1) +
    0.000165 * sinDeg(A2) +
    0.000164 * sinDeg(A3) +
    0.000126 * sinDeg(A4) +
    0.00011 * sinDeg(A5) +
    0.000062 * sinDeg(A6) +
    0.00006 * sinDeg(A7) +
    0.000056 * sinDeg(A8) +
    0.000047 * sinDeg(A9) +
    0.000042 * sinDeg(A10) +
    0.00004 * sinDeg(A11) +
    0.000037 * sinDeg(A12) +
    0.000035 * sinDeg(A13) +
    0.000023 * sinDeg(A14);

  // Convert JDE (TT) to JD (UT)
  const approxYear = 2000 + k / 12.3685;
  const deltaT = estimateDeltaTSeconds(approxYear);
  const jdUt = jde - deltaT / 86400;

  // Convert Julian Day (UT) to Unix epoch milliseconds
  const unixMs = (jdUt - 2440587.5) * 86400000;
  return new Date(unixMs);
}

/**
 * Return all full moon UTC Date instants that occur around a given calendar
 * year and 0-based monthIndex (covering a wide enough buffer for timezone
 * offsets and blue moons).
 */
export function getFullMoonInstantsForLocalMonth(
  year: number,
  monthIndex: number
): Date[] {
  const decimalYear = year + (monthIndex + 0.5) / 12;
  const centerLunation = Math.round((decimalYear - 2000) * 12.3685);
  const results: Date[] = [];

  for (let n = centerLunation - 2; n <= centerLunation + 2; n++) {
    const dt = computeFullMoonUtcByLunation(n);
    if (dt.getFullYear() === year && dt.getMonth() === monthIndex) {
      results.push(dt);
    }
  }

  return results;
}

const MOON_SHORT_WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MOON_SHORT_MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

export interface LocalFullMoon {
  dateKey: string;
  label: string; // e.g. "Fri, Jan 22"
}

export function getFullMoonsInMonth(
  year: number,
  monthIndex: number
): LocalFullMoon[] {
  const instants = getFullMoonInstantsForLocalMonth(year, monthIndex);
  return instants.map((localDate) => {
    const y = localDate.getFullYear();
    const m = String(localDate.getMonth() + 1).padStart(2, "0");
    const d = String(localDate.getDate()).padStart(2, "0");
    const dateKey = `${y}-${m}-${d}`;
    const label = `${MOON_SHORT_WEEKDAYS[localDate.getDay()]}, ${MOON_SHORT_MONTHS[localDate.getMonth()]} ${localDate.getDate()}`;
    return { dateKey, label };
  });
}

