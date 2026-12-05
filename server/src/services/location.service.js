/** Tra địa điểm qua Geoapify khi có key, hoặc Nominatim; dùng chung cache và hàng đợi. */
import { z } from "zod";
import { fail } from "../utils/domain-error.js";

const cache = new Map();
let running = Promise.resolve();
let lastRequest = 0;
let queued = 0;

/** Dùng chung hàng đợi cho tìm tên và tra GPS, tối đa một request mỗi 1.1 giây. */
async function geocode(key, endpoint, parameters, transform, provider = "nominatim") {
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
      const url = new URL(endpoint);
      url.search = new URLSearchParams({
        ...parameters,
        ...(provider === "geoapify"
          ? { format: "json", lang: "vi", apiKey: process.env.GEOAPIFY_API_KEY.trim() }
          : { format: "jsonv2", "accept-language": "vi" }),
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
        fail(503, "Chưa thể tra địa điểm. Vui lòng thử lại.");
      }
      if (response.status === 404) fail(404, "Chưa tìm thấy địa chỉ tại vị trí này.");
      if (!response.ok) {
        // Không log URL, tọa độ hoặc API key; chỉ ghi provider/status để chẩn đoán trên hosting.
        console.warn(`[Geocoding] provider=${provider} status=${response.status}`);
        if (provider === "geoapify" && [401, 403].includes(response.status))
          fail(503, "Khóa dịch vụ địa điểm chưa hợp lệ hoặc bị giới hạn quyền truy cập.");
        fail(503, "Dịch vụ địa điểm đang bận. Vui lòng thử lại sau.");
      }
      let body;
      try {
        body = await response.json();
      } catch {
        fail(502, "Dịch vụ địa điểm trả dữ liệu không hợp lệ.");
      }
      const value = transform(body);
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

/** Chuẩn hóa hai provider về cùng danh sách lựa chọn để FE không phụ thuộc cấu trúc bên ngoài. */
export async function searchLocations(query) {
  const q = z.string().trim().min(3).max(200).parse(query);
  if (process.env.GEOAPIFY_API_KEY?.trim()) {
    return geocode(
      "geoapify:search:" + q.toLocaleLowerCase("vi"),
      "https://api.geoapify.com/v1/geocode/search",
      { text: q, limit: "5" },
      (body) => {
        if (!Array.isArray(body?.results)) fail(502, "Dịch vụ địa điểm trả dữ liệu không hợp lệ.");
        return body.results
          .slice(0, 5)
          .map((row, index) => ({
            id: String(row.place_id || `geoapify-${index}-${row.lat}-${row.lon}`),
            label: String(row.formatted || "")
              .normalize("NFC")
              .trim()
              .slice(0, 300),
            latitude: Number(row.lat),
            longitude: Number(row.lon),
            provider: "geoapify",
          }))
          .filter(
            (row) =>
              row.label &&
              Number.isFinite(row.latitude) &&
              Number.isFinite(row.longitude) &&
              Math.abs(row.latitude) <= 90 &&
              Math.abs(row.longitude) <= 180,
          );
      },
      "geoapify",
    );
  }
  return geocode(
    "search:" + q.toLocaleLowerCase("vi"),
    process.env.GEOCODING_SEARCH_URL || "https://nominatim.openstreetmap.org/search",
    { q, limit: "5" },
    (rows) => {
      if (!Array.isArray(rows)) fail(502, "Dịch vụ địa điểm trả dữ liệu không hợp lệ.");
      return rows
        .slice(0, 5)
        .map((row) => ({
          id: String(row.place_id),
          label: String(row.display_name || "").slice(0, 300),
          latitude: Number(row.lat),
          longitude: Number(row.lon),
        }))
        .filter(
          (row) =>
            row.label &&
            Number.isFinite(row.latitude) &&
            Number.isFinite(row.longitude) &&
            Math.abs(row.latitude) <= 90 &&
            Math.abs(row.longitude) <= 180,
        );
    },
  );
}

/** Trả tên khu vực gần GPS; giữ nguyên tọa độ gốc của người dùng để tính khoảng cách. */
export async function reverseLocation(input) {
  const coordinates = z
    .object({
      latitude: z.preprocess(
        (value) =>
          value === null || (typeof value === "string" && !value.trim()) ? undefined : value,
        z.coerce.number().finite().min(-90).max(90),
      ),
      longitude: z.preprocess(
        (value) =>
          value === null || (typeof value === "string" && !value.trim()) ? undefined : value,
        z.coerce.number().finite().min(-180).max(180),
      ),
    })
    .parse(input);
  // Chỉ làm tròn dữ liệu gửi đi tra tên; không dùng tọa độ địa danh để thay GPS tính bán kính.
  const lat = coordinates.latitude.toFixed(3),
    lon = coordinates.longitude.toFixed(3);
  if (process.env.GEOAPIFY_API_KEY?.trim()) {
    const address = await geocode(
      `geoapify:reverse:${lat}:${lon}`,
      "https://api.geoapify.com/v1/geocode/reverse",
      { lat, lon, type: "street", limit: "1" },
      (body) => {
        if (!Array.isArray(body?.results)) fail(502, "Dịch vụ địa điểm trả dữ liệu không hợp lệ.");
        const row = body.results[0];
        if (!row) fail(404, "Chưa tìm thấy địa chỉ tại vị trí này.");
        if (typeof row.formatted !== "string" || !row.formatted.trim())
          fail(502, "Dịch vụ địa điểm trả dữ liệu không hợp lệ.");
        return { label: row.formatted.normalize("NFC").trim().slice(0, 300), provider: "geoapify" };
      },
      "geoapify",
    );
    return { ...address, ...coordinates };
  }
  // Tra tên khu vực bằng tọa độ làm tròn, không yêu cầu số nhà riêng tư.
  const address = await geocode(
    "reverse:" + lat + ":" + lon,
    process.env.GEOCODING_REVERSE_URL || "https://nominatim.openstreetmap.org/reverse",
    { lat, lon, zoom: "14", addressdetails: "1" },
    (row) => {
      if (row?.error) fail(404, "Chưa tìm thấy địa chỉ tại vị trí này.");
      if (typeof row?.display_name !== "string" || !row.display_name.trim())
        fail(502, "Dịch vụ địa điểm trả dữ liệu không hợp lệ.");
      return { label: row.display_name.normalize("NFC").trim().slice(0, 300) };
    },
  );
  return { ...address, ...coordinates };
}
