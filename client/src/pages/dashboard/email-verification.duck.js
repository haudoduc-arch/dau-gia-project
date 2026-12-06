/** Trạng thái form xác thực email thuộc trang tài khoản, không đặt trong component dùng chung. */
import { createDuck } from "../../shared/state/create-duck.js";
export const { actions, reducer } = createDuck("dashboard/email-verification");
