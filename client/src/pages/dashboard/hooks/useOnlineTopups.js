/**
 * Tạo/đọc yêu cầu nạp và theo dõi xác minh; không cộng tiền từ kết quả trên trình duyệt.
 */
import { dashboardApi } from "../api.js";
import { useCallback, useEffect, useRef, useReducer } from "react";
import { useSearchParams } from "react-router-dom";
import { money } from "../../../shared/lib/format.js";
import { useNotify } from "../../../features/notifications/notification-context.js";
import { actions, reducer } from "../duck.js";

export function useOnlineTopups({ onWalletChanged }) {
  const [state, dispatch] = useReducer(reducer, undefined, () => ({
    items: [],
    selected: null,
    creating: false,
    amount: "100000",
    busy: false,
    error: "",
  }));
  const { items, selected, creating, amount, busy, error } = state;
  const setItems = useCallback((payload) => dispatch(actions.setField("items", payload)), []);
  const setSelected = useCallback((payload) => dispatch(actions.setField("selected", payload)), []);
  const setCreating = useCallback((payload) => dispatch(actions.setField("creating", payload)), []);
  const setAmount = useCallback((payload) => dispatch(actions.setField("amount", payload)), []);
  const setBusy = useCallback((payload) => dispatch(actions.setField("busy", payload)), []);
  const setError = useCallback((payload) => dispatch(actions.setField("error", payload)), []);
  const notify = useNotify(),
    [params] = useSearchParams();

  const attempt = useRef(null),
    lock = useRef(false),
    mounted = useRef(true),
    selectedRef = useRef(null),
    changed = useRef(onWalletChanged);
  useEffect(() => {
    changed.current = onWalletChanged;
  }, [onWalletChanged]);
  // Chỉ thông báo/cập nhật ví theo trạng thái BE đã xác minh; tham số return không xác nhận tiền.
  const refresh = useCallback(async () => {
    try {
      const records = await dashboardApi.topups();
      if (!mounted.current) return;
      setItems(records);
      setError("");
      const previous = selectedRef.current,
        next = records.find((value) => value.id === previous?.id);
      if (next) {
        if (previous.status !== "SUCCESS" && next.status === "SUCCESS") {
          notify({
            type: "success",
            title: "Đã xác nhận tiền nạp",
            message: `Ví đã được cộng ${money(next.amount)} qua VNPAY Sandbox.`,
          });
          changed.current();
        }
        selectedRef.current = next;
        setSelected(next);
      }
    } catch (e) {
      if (mounted.current) setError(e.message);
    }
  }, [notify, setItems, setSelected, setError]);
  useEffect(() => {
    mounted.current = true;
    queueMicrotask(refresh);
    const timer = setInterval(refresh, 5000);
    window.addEventListener("auction:notifications-changed", refresh);
    return () => {
      mounted.current = false;
      clearInterval(timer);
      window.removeEventListener("auction:notifications-changed", refresh);
    };
  }, [refresh]);
  const returnedId = params.get("topup");
  useEffect(() => {
    if (!returnedId || !/^[a-f0-9-]{36}$/i.test(returnedId)) return;
    const abort = new AbortController();
    dashboardApi
      .topup(returnedId, abort.signal)
      .then((value) => {
        selectedRef.current = value;
        setSelected(value);
      })
      .catch((e) => {
        if (e.name !== "AbortError") notify({ type: "error", message: e.message });
      });
    return () => abort.abort();
  }, [returnedId, notify, setSelected]);
  function show(value) {
    selectedRef.current = value;
    setSelected(value);
  }
  function close() {
    selectedRef.current = null;
    setSelected(null);
  }
  /**
   * Tạo yêu cầu nạp từ số tiền người dùng nhập; giữ cùng mã yêu cầu nếu chưa nhận được phản hồi.
   */
  async function create(event) {
    event.preventDefault();
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    if (attempt.current?.amount !== amount)
      attempt.current = { amount, requestKey: crypto.randomUUID() };
    try {
      const value = await dashboardApi.createTopup(attempt.current);
      attempt.current = null;
      setCreating(false);
      show(value);
      await refresh();
      notify({
        type: "info",
        title: "Đã tạo yêu cầu nạp",
        message:
          "Mở cổng VNPAY Sandbox để thử thanh toán. Ví chỉ được cộng sau khi máy chủ xác minh giao dịch.",
      });
    } catch (e) {
      if (e.status && e.status < 500) attempt.current = null;
      notify({ type: "error", message: e.message });
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return {
    params,
    items,
    selected,
    creating,
    setCreating,
    amount,
    setAmount,
    busy,
    error,
    refresh,
    show,
    close,
    create,
  };
}
