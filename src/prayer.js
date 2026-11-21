// Waktu sholat offline (tanpa internet), persamaan NOAA/Meeus. Akurat kira-kira +/- 2 menit.
// Mengikuti kebiasaan Kemenag RI: Subuh -20 derajat, Isya -18 derajat, Ashar bayangan 1x tinggi benda,
// Maghrib saat matahari terbenam (-0,833 derajat), ditambah ihtiyat 2 menit dan dibulatkan ke atas ke menit penuh.
const IHTIYAT_MIN = 2;
const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;

function prayerTimes(date, lat, lon) {
  const jdn = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12) / 86400000 + 2440587.5;
  const n = Math.round(jdn - 2451545.0);
  const jStar = n - lon / 360;
  const M = (357.5291 + 0.98560028 * jStar) % 360;
  const C = 1.9148 * Math.sin(rad(M)) + 0.02 * Math.sin(rad(2 * M)) + 0.0003 * Math.sin(rad(3 * M));
  const lam = (M + C + 180 + 102.9372) % 360;
  const jTransit = 2451545.0 + jStar + 0.0053 * Math.sin(rad(M)) - 0.0069 * Math.sin(rad(2 * lam));
  const delta = Math.asin(Math.sin(rad(lam)) * Math.sin(rad(23.4397)));
  const transitMs = (jTransit - 2440587.5) * 86400000;

  const hourAngle = (altDeg) => {
    const c = (Math.sin(rad(altDeg)) - Math.sin(rad(lat)) * Math.sin(delta)) / (Math.cos(rad(lat)) * Math.cos(delta));
    return deg(Math.acos(Math.min(1, Math.max(-1, c))));
  };
  const at = (altDeg, sign) => transitMs + sign * (hourAngle(altDeg) / 360) * 86400000;
  const fin = (ms) => new Date(Math.ceil((ms + IHTIYAT_MIN * 60000) / 60000) * 60000);
  const asrAlt = deg(Math.atan(1 / (1 + Math.tan(Math.abs(rad(lat) - delta)))));

  return {
    subuh: fin(at(-20, -1)),
    dzuhur: fin(transitMs),
    ashar: fin(at(asrAlt, 1)),
    maghrib: fin(at(-0.833, 1)),
    isya: fin(at(-18, 1))
  };
}
const maghribFor = (date, lat, lon) => prayerTimes(date, lat, lon).maghrib;
module.exports = { prayerTimes, maghribFor };
