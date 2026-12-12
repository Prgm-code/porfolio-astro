import { getTimes } from "suncalc";

const latitude = -41.4693;
const longitude = -72.9424;
const endpoint = `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${latitude}&lon=${longitude}`;
const hour = 3_600_000;
const cacheKey = "prgm:forecast";

export type Theme = "light" | "dark";
export type Weather = "clear" | "rain";
type Forecast = { start: number; weather: Weather };
type Period = {
  time: string;
  data: { next_1_hours?: { details: { precipitation_amount: number } } };
};

// Los instantes solares y el pronóstico se comparan en UTC, incluso fuera de Chile.
function daylight(now: Date): Theme {
  const { sunrise, sunset } = getTimes(now, latitude, longitude);
  return sunrise && sunset && now >= sunrise && now < sunset ? "light" : "dark";
}

function readForecast(): Forecast | undefined {
  try {
    const item = JSON.parse(localStorage.getItem(cacheKey) || "null");
    if (
      Number.isFinite(item?.start) &&
      (item.weather === "clear" || item.weather === "rain")
    )
      return item;
  } catch {}
}

async function forecastForNow(): Promise<Forecast> {
  const response = await fetch(endpoint, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error("Weather unavailable");
  const periods: Period[] = (await response.json()).properties.timeseries;
  const now = Date.now();
  const period = periods.find(({ time }) => {
    const start = Date.parse(time);
    return start <= now && now < start + hour;
  });
  const mm = period?.data.next_1_hours?.details.precipitation_amount;
  if (!period || typeof mm !== "number" || !Number.isFinite(mm) || mm < 0)
    throw new Error("Missing precipitation");
  return { start: Date.parse(period.time), weather: mm > 0 ? "rain" : "clear" };
}

export function watchConditions(
  update: (theme: Theme, weather: Weather) => void,
) {
  let forecast = readForecast();
  let retryAfter = 0;
  let loading = false;

  function render() {
    // Ante un fallo de red se admite la última lectura durante tres horas.
    const age = forecast ? Date.now() - forecast.start : Infinity;
    update(
      daylight(new Date()),
      forecast && age >= 0 && age < 3 * hour ? forecast.weather : "clear",
    );
  }

  async function refresh() {
    render();
    if (document.hidden) return;
    const now = Date.now();
    if (loading || now < retryAfter) return;
    if (forecast && forecast.start <= now && now < forecast.start + hour)
      return;
    loading = true;
    try {
      forecast = await forecastForNow();
      try {
        localStorage.setItem(cacheKey, JSON.stringify(forecast));
      } catch {}
      render();
    } catch {
      retryAfter = Date.now() + 15 * 60_000;
    } finally {
      loading = false;
    }
  }

  void refresh();
  document.addEventListener("visibilitychange", refresh);
  window.setInterval(refresh, 60_000);
}
