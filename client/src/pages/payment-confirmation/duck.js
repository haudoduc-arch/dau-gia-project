/** Trạng thái trang nhận link thanh toán; không lưu mã hoặc vé trong storage. */
import { createDuck } from "../../shared/state/create-duck.js";
const duck = createDuck("payment-confirmation");
export const { actions, reducer } = duck;
