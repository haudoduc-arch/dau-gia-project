/** Kiểm tra tọa độ địa điểm và bộ lọc bán kính; không chấp nhận bộ tọa độ thiếu hoặc vô hạn. */
import { z } from "zod";

export const locationInput = z.object({
  label: z.string().trim().min(2).max(300),
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
});

export function nearbyInput(url) {
  const names = ["latitude", "longitude", "radiusKm"];
  if (!names.some((name) => url.searchParams.has(name))) return null;
  return z
    .object({
      latitude: z.coerce.number().finite().min(-90).max(90),
      longitude: z.coerce.number().finite().min(-180).max(180),
      radiusKm: z.coerce.number().finite().min(0.1).max(500),
    })
    .parse(
      Object.fromEntries(
        names.map((name) => [name, url.searchParams.get(name)?.trim() || undefined]),
      ),
    );
}
