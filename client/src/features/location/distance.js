/** Khoảng cách đường thẳng theo km cho danh sách đã lưu; bộ lọc catalog chính được tính ở DB. */
export function distanceKm(origin, destination) {
  const radians = (value) => (value * Math.PI) / 180;
  const lat1 = radians(origin.latitude),
    lat2 = radians(Number(destination.latitude));
  const dlat = lat2 - lat1,
    dlon = radians(Number(destination.longitude) - origin.longitude);
  const a = Math.sin(dlat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dlon / 2) ** 2;
  return 6371.0088 * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, a))));
}
