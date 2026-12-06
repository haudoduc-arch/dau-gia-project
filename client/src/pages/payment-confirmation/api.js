/** API thanh toán chỉ gửi vé/mã Firebase trong body tới BE. */
import { api } from "../../shared/api/client.js";
export const paymentApi = {
  details: (id, token, signal) =>
    api("orders/" + id + "/payment-email/details", { token }, { signal }),
  confirm: (id, input) =>
    api("orders/" + id + "/payment-email/confirm", input, { signal: AbortSignal.timeout(20000) }),
  pay: (id, token) => api("orders/" + id + "/pay", { token }),
};
