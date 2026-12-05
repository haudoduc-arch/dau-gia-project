/** Trạng thái tra cứu vị trí dùng chung cho đăng bán và bộ lọc. */
import { createDuck } from "../../shared/state/create-duck.js";
export const { actions, reducer, selectors } = createDuck("location");
