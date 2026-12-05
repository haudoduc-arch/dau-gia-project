/** Tra địa điểm bằng Nominatim khi người dùng bấm tìm; cache và giới hạn một yêu cầu mỗi giây. */
import { z } from "zod";
import { fail } from "../utils/domain-error.js";

const cache = new Map();
let running = Promise.resolve();
let lastRequest = 0;
let queued = 0;

export async function searchLocations(query) {
  const q = z.string().trim().min(3).max(200).parse(query);
  const key = q.toLocaleLowerCase("vi");
  const cached = cache.get(key);
  if (cached && cached.expires > Date.now()) return cached.value;
  if (queued >= 5) fail(429, "Tra cứu địa điểm đang bận. Vui lòng thử lại sau.");
  queued++;
  const task = running
    .catch(() => {})
    .then(async () => {
      const existing = cache.get(key);
      if (existing && existing.expires > Date.now()) return existing.value;
      await new Promise((resolve) =>
        setTimeout(resolve, Math.max(0, 1100 - (Date.now() - lastRequest))),
      );
      lastRequest = Date.now();
      const url = new URL(
        process.env.GEOCODING_SEARCH_URL || "https://nominatim.openstreetmap.org/search",
      );
      url.search = new URLSearchParams({
        q,
        format: "jsonv2",
        limit: "5",
        "accept-language": "vi",
      }).toString();
      let response;
      try {
        response = await fetch(url, {
          headers: {
            "User-Agent": "DauGiaProject/1.0 (https://github.com/haudoduc-arch/dau-gia-project)",
          },
          signal: AbortSignal.timeout(10000),
        });
      } catch {
        fail(503, "Chưa thể tra địa điểm. Thử lại hoặc dùng vị trí hiện tại.");
      }
      if (!response.ok) fail(503, "Dịch vụ địa điểm đang bận. Vui lòng thử lại sau.");
      let rows;
      try {
        rows = await response.json();
      } catch {
        fail(502, "Dịch vụ địa điểm trả dữ liệu không hợp lệ.");
      }
      if (!Array.isArray(rows)) fail(502, "Dịch vụ địa điểm trả dữ liệu không hợp lệ.");
      const value = rows
        .map((row) => ({
          id: String(row.place_id),
          label: String(row.display_name).slice(0, 300),
          latitude: Number(row.lat),
          longitude: Number(row.lon),
        }))
        .filter(
          (row) =>
            Number.isFinite(row.latitude) &&
            Number.isFinite(row.longitude) &&
            Math.abs(row.latitude) <= 90 &&
            Math.abs(row.longitude) <= 180,
        );
      if (cache.size >= 200) cache.delete(cache.keys().next().value);
      cache.set(key, { value, expires: Date.now() + 3600000 });
      return value;
    });
  running = task;
  try {
    return await task;
  } finally {
    queued--;
  }
}
