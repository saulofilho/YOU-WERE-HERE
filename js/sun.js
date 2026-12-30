// Where the sun is overhead now. Short formula from the Astronomical Almanac, good to hundredths of a degree. ?now= shows another moment.
const RAD = Math.PI / 180, parte = Date.parse(new URLSearchParams(location.search).get('now')), salto = isNaN(parte) ? 0 : parte - Date.now(); let em = -1, onde;
export function sol() {
  const d = Date.now() + salto; if (d - em < 6e4) return onde; em = d; const n = d / 864e5 - 10957.5, g = (357.528 + .9856003 * n) * RAD, e = 23.439 * RAD, l = (280.46 + .9856474 * n + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * RAD;
  return onde = [((Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)) / RAD - 280.46062 - 360.98564737 * n + 180) % 360 + 360) % 360 - 180, Math.asin(Math.sin(e) * Math.sin(l)) / RAD]; // longitude, latitude
}
