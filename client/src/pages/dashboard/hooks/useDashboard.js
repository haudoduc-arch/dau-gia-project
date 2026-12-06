/**
 * Tải dữ liệu hồ sơ và điều phối các thao tác ví, đơn, hủy phiên và quản trị.
 */
import { dashboardApi, loadDashboard } from "../api.js";
import { useCallback, useEffect, useRef, useReducer } from "react";
import { useSearchParams } from "react-router-dom";
import { money } from "../../../shared/lib/format.js";
import { useNotify } from "../../../features/notifications/notification-context.js";
import { actions, reducer, selectors } from "../duck.js";

export function useDashboard({ user, onProfileSaved }) {
  const [state, dispatch] = useReducer(reducer, undefined, () => ({
    data: null,
    error: "",
    dialog: null,
    busy: false,
    reason: "",
    amount: "1000000",
    fullName: user.fullName,
    remindersEnabled: user.remindersEnabled !== false,
  }));
  const { data, error, dialog, busy, reason, amount, fullName, remindersEnabled } = state;
  const setRemindersEnabled = useCallback(
    (payload) => dispatch(actions.setField("remindersEnabled", payload)),
    [],
  );
  const setData = useCallback((payload) => dispatch(actions.setField("data", payload)), []);
  const setError = useCallback((payload) => dispatch(actions.setField("error", payload)), []);
  const setDialog = useCallback((payload) => dispatch(actions.setField("dialog", payload)), []);
  const setBusy = useCallback((payload) => dispatch(actions.setField("busy", payload)), []);
  const setReason = useCallback((payload) => dispatch(actions.setField("reason", payload)), []);
  const setAmount = useCallback((payload) => dispatch(actions.setField("amount", payload)), []);
  const setFullName = useCallback((payload) => dispatch(actions.setField("fullName", payload)), []);
  const [params, setParams] = useSearchParams(),
    notify = useNotify();

  const actionLock = useRef(false),
    topupAttempt = useRef(null),
    alive = useRef(true);
  const role = user.role;
  const tabs = [
    ["overview", "Tổng quan"],
    ["account", "Tài khoản"],
    ["wallet", "Ví & đặt cọc"],
    ["participations", "Phiên tham gia"],
    ["selling", "Phiên của tôi"],
    ["orders", "Đơn hàng"],
    ["bids", "Lịch sử trả giá"],
    ["saved", "Đã lưu"],
    ...(user.role === "ADMIN"
      ? [
          ["admin", "Duyệt & xác minh"],
          ["results", "Kết quả đấu giá"],
          ["topups", "Giao dịch nạp ví"],
        ]
      : []),
  ];
  const requested = params.get("tab") || "overview",
    tab = tabs.some(([id]) => id === requested) ? requested : "overview";
  const refresh = useCallback(async () => {
    try {
      const result = await loadDashboard(role);
      if (alive.current) {
        setData(result);
        setError("");
      }
    } catch (e) {
      if (alive.current) setError(e.message);
    }
  }, [role, setData, setError]);
  useEffect(() => {
    alive.current = true;
    queueMicrotask(refresh);
    const timer = setInterval(refresh, 10000);
    window.addEventListener("auction:notifications-changed", refresh);
    return () => {
      alive.current = false;
      clearInterval(timer);
      window.removeEventListener("auction:notifications-changed", refresh);
    };
  }, [refresh]);
  function open(type, item) {
    setReason("");
    setDialog({ type, item });
  }
  /**
   * Chạy thao tác dashboard có khóa chống gửi lặp, tải lại dữ liệu và báo kết quả.
   */
  async function act(path, body, message) {
    if (actionLock.current) return false;
    actionLock.current = true;
    setBusy(true);
    try {
      await dashboardApi.request(path, body);
      await refresh();
      window.dispatchEvent(new Event("auction:admin-changed"));
      notify({ type: "success", message });
      setDialog(null);
      return true;
    } catch (e) {
      notify({ type: "error", message: e.message });
      return false;
    } finally {
      actionLock.current = false;
      setBusy(false);
    }
  }
  async function topup(event) {
    event.preventDefault();
    if (topupAttempt.current?.amount !== amount)
      topupAttempt.current = { amount, requestKey: crypto.randomUUID() };
    if (
      await act("wallet/topups", topupAttempt.current, `Đã nạp ${money(amount)} tiền demo vào ví.`)
    )
      topupAttempt.current = null;
  }
  async function saveProfile(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const updated = await dashboardApi.request("auth/profile", { fullName, remindersEnabled });
      onProfileSaved(updated);
      notify({
        type: "success",
        message: "Thông tin tài khoản đã được cập nhật.",
      });
    } catch (e) {
      notify({ type: "error", message: e.message });
    } finally {
      setBusy(false);
    }
  }

  const pending = selectors.pendingOrders(state, user.id);

  return {
    remindersEnabled,
    setRemindersEnabled,
    setParams,
    data,
    error,
    dialog,
    setDialog,
    busy,
    reason,
    setReason,
    amount,
    setAmount,
    fullName,
    setFullName,
    tabs,
    tab,
    refresh,
    open,
    act,
    topup,
    saveProfile,
    pending,
  };
}
