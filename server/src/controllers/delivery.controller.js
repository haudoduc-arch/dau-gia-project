/** API giao nhận chỉ dành cho các bên của đơn, admin chỉ được đọc để đối chiếu. */
import { endpoint } from "../utils/endpoint.js";
import { uuid } from "../validators/common.validator.js";
import { deliveryInput } from "../validators/delivery.validator.js";
import * as service from "../services/delivery.service.js";
/** GET /api/orders/:orderId/delivery: đọc thông tin nhận/gửi hàng và lịch sử của đơn được phép xem. */
export const delivery = endpoint((req) =>
  service.getDelivery(uuid.parse(req.params.orderId), req.user),
);
/** POST /api/orders/:orderId/delivery: lưu địa chỉ, người bán gửi hàng hoặc người mua xác nhận đã nhận. */
export const updateDelivery = endpoint((req) =>
  service.updateDelivery(uuid.parse(req.params.orderId), req.user, deliveryInput.parse(req.body)),
);
