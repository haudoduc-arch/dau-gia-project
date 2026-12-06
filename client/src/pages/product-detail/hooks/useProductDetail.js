/**
 * Quản lý ảnh/tab, cọc, xác nhận giá và thử lại; component chỉ nhận dữ liệu và callback.
 */
import { productApi } from "../api.js";
import { useEffect, useRef, useReducer, useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { money, phaseOf } from "../../../shared/lib/format.js";
import { useAuction } from "./useAuction.js";
import { useNotify } from "../../../features/notifications/notification-context.js";
import { actions, reducer } from "../duck.js";

export function useProductDetail({ id, user }) {
  const [state, dispatch] = useReducer(reducer, undefined, () => ({
    image: null,
    tab: "description",
    dialog: null,
    busy: false,
    amount: "",
    retryPending: false,
    inlineError: "",
    wallet: null,
    history: null,
    historyPage: 1,
    acceptRules: false,
  }));
  const {
    acceptRules,
    image,
    tab,
    dialog,
    busy,
    amount,
    retryPending,
    inlineError,
    wallet,
    history: pagedHistory,
    historyPage,
  } = state;
  const setImage = useCallback((payload) => dispatch(actions.setField("image", payload)), []);
  const setTab = useCallback((payload) => dispatch(actions.setField("tab", payload)), []);
  const setDialog = useCallback((payload) => dispatch(actions.setField("dialog", payload)), []);
  const setBusy = useCallback((payload) => dispatch(actions.setField("busy", payload)), []);
  const setAmount = useCallback((payload) => dispatch(actions.setField("amount", payload)), []);
  const setRetryPending = useCallback(
    (payload) => dispatch(actions.setField("retryPending", payload)),
    [],
  );
  const setInlineError = useCallback(
    (payload) => dispatch(actions.setField("inlineError", payload)),
    [],
  );
  const setWallet = useCallback((payload) => dispatch(actions.setField("wallet", payload)), []);
  const setHistory = useCallback((payload) => dispatch(actions.setField("history", payload)), []);
  const setHistoryPage = useCallback(
    (payload) => dispatch(actions.setField("historyPage", payload)),
    [],
  );
  const setAcceptRules = useCallback(
    (payload) => dispatch(actions.setField("acceptRules", payload)),
    [],
  );
  const { auction: snapshot, error, connection, now, refresh } = useAuction(id, user?.id);

  const a = snapshot || {
    images: [],
    starting_price: "0",
    current_price: "0",
    nextMinimum: "0",
    custom_increment: "1",
    deposit_amount: "0",
  };
  const notify = useNotify(),
    navigate = useNavigate(),
    location = useLocation();

  const attempt = useRef(null),
    actionLock = useRef(false);
  const productName = a?.name;
  useEffect(() => {
    if (productName) document.title = `${productName} · Found`;
  }, [productName]);
  useEffect(() => {
    if (historyPage === 1) return;
    const abort = new AbortController();
    productApi
      .history(id, historyPage, abort.signal)
      .then(setHistory)
      .catch((e) => {
        if (e.name !== "AbortError") setHistory({ error: e.message });
      });
    return () => abort.abort();
  }, [id, historyPage, a?.bid_count, setHistory]);

  // Trang đầu lấy từ snapshot/socket để không GET lịch sử thêm sau mỗi bid.
  const history =
    historyPage === 1 && snapshot
      ? {
          items: snapshot.bids.slice(0, 10),
          pagination: {
            page: 1,
            limit: 10,
            total: snapshot.bid_count,
            totalPages: Math.ceil(snapshot.bid_count / 10),
          },
        }
      : historyPage === 1
        ? null
        : pagedHistory;
  const phase = phaseOf(a, now),
    isOpen = phase === "ACTIVE",
    isSeller = user?.id === a.seller_id,
    held = a.participation?.status === "HELD";
  const gallery = a.images?.length
    ? a.images.map((item) => item.image_url)
    : [a.image].filter(Boolean);
  const selectedImage = gallery.includes(image) ? image : gallery[0];
  const minimum = a.nextMinimum,
    step = a.custom_increment;
  const liveLabel =
    connection === "live"
      ? "Đã kết nối trực tiếp"
      : connection === "connecting"
        ? "Đang kết nối…"
        : "Đang kết nối lại · tự cập nhật mỗi 5 giây";
  function signIn() {
    navigate("/login", { state: { from: location.pathname } });
  }
  /**
   * Đọc lại trạng thái trước khi mở bước giữ cọc hoặc xác nhận trả giá.
   */
  async function openBid() {
    if (!user) return signIn();
    if ((!isOpen && phase !== "SCHEDULED") || isSeller || (phase === "SCHEDULED" && held)) return;
    setInlineError("");
    setBusy(true);
    try {
      const latest = await refresh();
      if (!held) {
        setAcceptRules(false);
        setWallet(await productApi.wallet());
        setDialog("deposit");
      } else {
        attempt.current = null;
        setRetryPending(false);
        setAmount(latest?.nextMinimum || minimum);
        setDialog("bid");
      }
    } catch (e) {
      notify({ type: "error", message: e.message });
    } finally {
      setBusy(false);
    }
  }
  /**
   * Gửi sự đồng ý quy chế và yêu cầu giữ cọc, rồi đồng bộ lại thông tin tham gia.
   */
  async function join() {
    if (actionLock.current) return;
    actionLock.current = true;
    setBusy(true);
    setInlineError("");
    try {
      await productApi.join(id, { acceptRules, rulesVersion: a.rules.version });
      await refresh();
      setDialog(null);
      notify({
        type: "success",
        title: "Đã giữ tiền cọc",
        message: `${money(a.deposit_amount)} được giữ cho phiên này. Bạn có thể bắt đầu trả giá.`,
      });
    } catch (e) {
      setInlineError(e.message);
      notify({ type: "error", message: e.message });
    } finally {
      actionLock.current = false;
      setBusy(false);
    }
  }
  /**
   * Gửi đúng mức giá người mua xác nhận; giữ mã yêu cầu khi mất phản hồi để kiểm tra lại không tạo
   * trùng.
   */
  async function submitBid(event) {
    event.preventDefault();
    if (actionLock.current) return;
    const retrying = retryPending && attempt.current?.amount === amount;
    if (
      !retrying &&
      (!/^\d{1,15}$/.test(amount) ||
        BigInt(amount) < BigInt(a.nextMinimum) ||
        (BigInt(amount) - BigInt(a.starting_price)) % BigInt(step) !== 0n)
    ) {
      setInlineError(`Giá cần từ ${money(a.nextMinimum)} và đúng bước ${money(step)}.`);
      return;
    }
    actionLock.current = true;
    setBusy(true);
    setInlineError("");
    if (attempt.current?.amount !== amount)
      attempt.current = { amount, requestKey: crypto.randomUUID() };
    try {
      const accepted = await productApi.bid(id, attempt.current);
      attempt.current = null;
      dispatch(actions.bidAccepted());
      await refresh();
      notify({
        type: "success",
        title: "Trả giá thành công",
        message: `Máy chủ đã ghi nhận ${money(accepted.amount)} cho ${a.name}.`,
      });
    } catch (e) {
      if (e.status) attempt.current = null;
      setRetryPending(!e.status);
      setInlineError(e.message);
      notify({
        type: "error",
        title: e.status === 409 ? "Giá hoặc trạng thái phiên đã thay đổi" : "Chưa thể trả giá",
        message: e.message,
      });
      await refresh();
    } finally {
      actionLock.current = false;
      setBusy(false);
    }
  }
  const disabled =
    (!isOpen && !(phase === "SCHEDULED" && !held)) ||
    isSeller ||
    busy ||
    (!user?.verified && !!user);
  const bidText = !user
    ? "Đăng nhập để tham gia"
    : isSeller
      ? "Đây là phiên của bạn"
      : !user.verified
        ? "Tài khoản đang chờ xác minh"
        : phase === "SCHEDULED"
          ? held
            ? "Đã đặt cọc · chờ mở phiên"
            : "Đặt cọc trước giờ mở phiên"
          : !isOpen
            ? {
                PENDING: "Phiên đang chờ duyệt",
                REJECTED: "Phiên chưa được duyệt",
                CANCELLED: "Phiên đã hủy",
              }[phase] || "Phiên đã kết thúc"
            : held
              ? "Trả giá ngay"
              : "Đặt cọc để tham gia";

  function changeBidAmount(value) {
    attempt.current = null;
    dispatch(actions.bidEdited(value));
  }
  return {
    changeBidAmount,
    acceptRules,
    setAcceptRules,
    a: snapshot,
    error,
    connection,
    now,
    refresh,
    setImage,
    tab,
    setTab,
    dialog,
    setDialog,
    busy,
    amount,
    retryPending,
    inlineError,
    wallet,
    history,
    historyPage,
    setHistoryPage,
    phase,
    isOpen,
    gallery,
    selectedImage,
    minimum,
    step,
    liveLabel,
    openBid,
    join,
    submitBid,
    disabled,
    bidText,
  };
}
