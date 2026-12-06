/**
 * Tập hợp lời gọi API cho ví, đơn, báo cáo và nạp tiền; component và hook không phải lặp lại địa
 * chỉ HTTP.
 */
import { api, API_URL } from "../../shared/api/client.js";
import { getSession } from "../../shared/auth/session.js";

export const dashboardApi = {
  request: api,
  adminList: (kind, params, signal) => api("admin/" + kind + "?" + params, undefined, { signal }),
  delivery: (id, signal) => api("orders/" + id + "/delivery", undefined, { signal }),
  updateDelivery: (id, input) => api("orders/" + id + "/delivery", input),
  topups: () => api("wallet/topups/online"),
  topup: (id, signal) => api("wallet/topups/online/" + id, undefined, { signal }),
  createTopup: (input) => api("wallet/topups/online", input),
  adminTopups: () => api("admin/topups"),
  categories: (signal) => api("categories", undefined, { signal }),
  report: (params, signal) => api("admin/reports/auctions?" + params, undefined, { signal }),
  async reportCsv(params) {
    const response = await fetch(API_URL + "/api/admin/reports/auctions.csv?" + params, {
      headers: { Authorization: "Bearer " + getSession()?.token },
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error((await response.json()).error || "Không thể xuất báo cáo.");
    return response.blob();
  },
};

/**
 * Tải dữ liệu ví, đơn và lịch sử; bổ sung dữ liệu quản trị khi tài khoản có vai trò ADMIN.
 */
export async function loadDashboard(role) {
  const paths = {
    wallet: "wallet",
    orders: "orders",
    own: "me/auctions",
    bids: "me/bids",
    deposits: "me/deposits",
    participations: "me/participations",
    saved: "watchlist",
    methods: "wallet/payment-methods",
  };
  if (role === "ADMIN")
    Object.assign(paths, {
      stats: "admin/stats",
    });
  const entries = await Promise.all(
    Object.entries(paths).map(async ([key, path]) => [key, await api(path)]),
  );
  return { adminAuctions: [], users: [], ...Object.fromEntries(entries) };
}
