/** Tra địa điểm qua BE; chỉ gọi khi người dùng chủ động bấm tìm. */
import { api } from "../../shared/api/client.js";
export const locationApi = {
  reverse: (latitude, longitude) =>
    api(
      "locations/reverse?" +
        new URLSearchParams({ latitude: String(latitude), longitude: String(longitude) }),
    ),
  search: (query) => api("locations/search?" + new URLSearchParams({ q: query })),
};
