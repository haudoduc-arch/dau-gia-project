/**
 * Quản lý form hai bước, kiểm dữ liệu rồi gửi sản phẩm cùng phiên để duyệt.
 */
import { listingApi } from "../api.js";
import { useEffect, useRef, useReducer, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useNotify } from "../../../features/notifications/notification-context.js";
import { actions, reducer } from "../duck.js";

export function useCreateAuction() {
  const [params] = useSearchParams();
  const editId = params.get("edit"),
    editing = Boolean(editId);
  const initialized = useRef(null);
  const [state, dispatch] = useReducer(reducer, undefined, () => ({
    categories: null,
    error: "",
    busy: false,
    uploading: false,
    step: 1,
    form: {
      name: "",
      qualityRequested: false,
      categoryId: "",
      condition: "",
      description: "",
      story: "",
      material: "",
      dimensions: "",
      origin: "",
      includes: "",
      shippingInfo: "",
      location: null,
      images: "",
      startingPrice: "1000000",
      customIncrement: "50000",
      depositAmount: "100000",
      startTime: "",
      endTime: "",
    },
  }));
  const { categories, error, busy, uploading, step, form } = state;
  const setUploading = useCallback((value) => dispatch(actions.setField("uploading", value)), []);
  const setCategories = useCallback(
    (payload) => dispatch(actions.setField("categories", payload)),
    [],
  );
  const setError = useCallback((payload) => dispatch(actions.setField("error", payload)), []);
  const setBusy = useCallback((payload) => dispatch(actions.setField("busy", payload)), []);
  const setStep = useCallback((payload) => dispatch(actions.setField("step", payload)), []);
  const setForm = useCallback((payload) => dispatch(actions.setField("form", payload)), []);
  const notify = useNotify(),
    navigate = useNavigate(),
    lock = useRef(false);

  const load = useCallback(async () => {
    try {
      if (editId && !/^[a-f0-9-]{36}$/i.test(editId))
        throw new Error("Mã phiên cần sửa chưa hợp lệ.");
      const [values, listing] = await Promise.all([
        listingApi.categories(),
        editing ? listingApi.detail(editId) : null,
      ]);
      if (listing && !listing.editable)
        throw new Error("Phiên đã mở hoặc có người đặt cọc/trả giá, không thể chỉnh sửa.");
      if (listing && initialized.current !== editId) {
        const localTime = (value) => {
          const date = new Date(value);
          return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
            .toISOString()
            .slice(0, 16);
        };
        // Chỉ nạp form lần đầu; bấm thử lại không ghi đè phần người bán đang chỉnh.
        setForm((f) => ({
          ...f,
          name: listing.name,
          qualityRequested: Boolean(listing.quality_requested),
          categoryId: listing.category_id,
          condition: listing.condition,
          description: listing.description,
          story: listing.story,
          shippingInfo: listing.shipping_info,
          location: listing.location_label
            ? {
                label: listing.location_label,
                latitude: listing.latitude,
                longitude: listing.longitude,
              }
            : null,
          images: listing.images.map((i) => i.image_url).join("\n"),
          material: listing.specifications?.material || "",
          dimensions: listing.specifications?.dimensions || "",
          origin: listing.specifications?.origin || "",
          includes: listing.specifications?.includes || "",
          startingPrice: listing.starting_price,
          customIncrement: listing.custom_increment,
          depositAmount: listing.deposit_amount,
          startTime: localTime(listing.start_time),
          endTime: localTime(listing.end_time),
        }));
        initialized.current = editId;
      }
      setCategories(values);
      setForm((f) => ({
        ...f,
        categoryId: f.categoryId || values[0]?.id || "",
      }));
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }, [editId, editing, setCategories, setForm, setError]);
  useEffect(() => {
    queueMicrotask(load);
  }, [load]);
  const imageUrls = form.images
    .split(/\r?\n/)
    .map((v) => v.trim())
    .filter(Boolean);
  function change(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
    setError("");
  }
  /**
   * Kiểm các trường và điều kiện của form trước khi cho chuyển bước hoặc gửi lên máy chủ.
   */
  function validate(submittedAt) {
    if (uploading) return "Vui lòng chờ tải ảnh xong trước khi tiếp tục.";
    if (!form.location) return "Chọn địa điểm giao nhận để người mua tìm sản phẩm quanh họ.";
    if (!form.name.trim() || !form.categoryId || !form.condition.trim() || !form.description.trim())
      return "Vui lòng nhập tên, danh mục, tình trạng và mô tả sản phẩm.";
    if (
      imageUrls.length > 8 ||
      imageUrls.some((v) => {
        try {
          const url = new URL(v);
          return !["http:", "https:"].includes(url.protocol);
        } catch {
          return true;
        }
      })
    )
      return "Mỗi sản phẩm có tối đa 8 ảnh. Một ảnh chưa hợp lệ, vui lòng bỏ ảnh đó và tải lại.";
    if (
      !/^\d{1,15}$/.test(form.startingPrice) ||
      BigInt(form.startingPrice) <= 0n ||
      !/^\d{1,15}$/.test(form.customIncrement) ||
      BigInt(form.customIncrement) <= 0n
    )
      return "Giá khởi điểm và bước giá phải là số nguyên dương.";
    if (
      !/^\d{1,15}$/.test(form.depositAmount) ||
      BigInt(form.depositAmount) > BigInt(form.startingPrice)
    )
      return "Tiền cọc phải từ 0 đến giá khởi điểm.";
    if (
      !form.endTime ||
      new Date(form.endTime) <= new Date(form.startTime || submittedAt) ||
      new Date(form.endTime) <= new Date(submittedAt)
    )
      return "Thời gian kết thúc phải sau thời gian bắt đầu và ở tương lai.";
    return "";
  }
  /**
   * Kiểm dữ liệu form và gửi thao tác người dùng đã xác nhận.
   */
  async function submit(event) {
    event.preventDefault();
    const submittedAt = performance.timeOrigin + event.timeStamp;
    const issue = validate(submittedAt);
    if (issue) {
      setError(issue);
      notify({ type: "error", message: issue });
      return;
    }
    if (step === 1) {
      setStep(2);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const save = (input) =>
        editing ? listingApi.update(editId, input) : listingApi.create(input);
      const result = await save({
        name: form.name.trim(),
        qualityRequested: form.qualityRequested,
        categoryId: form.categoryId,
        condition: form.condition.trim(),
        description: form.description.trim(),
        story: form.story.trim(),
        shippingInfo: form.shippingInfo.trim(),
        location: form.location,
        images: imageUrls,
        specifications: {
          material: form.material,
          dimensions: form.dimensions,
          origin: form.origin,
          includes: form.includes,
        },
        startingPrice: form.startingPrice,
        customIncrement: form.customIncrement,
        depositAmount: form.depositAmount,
        startTime: new Date(form.startTime || submittedAt).toISOString(),
        endTime: new Date(form.endTime).toISOString(),
      });
      notify({
        type: "success",
        title: editing ? "Đã cập nhật và gửi duyệt lại" : "Đã gửi phiên đấu giá",
        message: "Sản phẩm sẽ xuất hiện công khai sau khi quản trị viên duyệt.",
      });
      navigate(`/product/${result.id}`);
    } catch (e) {
      setError(e.message);
      notify({ type: "error", message: e.message });
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return {
    editing,
    categories,
    error,
    busy,
    step,
    setStep,
    form,
    load,
    imageUrls,
    uploading,
    setUploading,
    addImage: (url) =>
      setForm((current) => ({
        ...current,
        images: [
          ...current.images
            .split(/\r?\n/)
            .map((value) => value.trim())
            .filter(Boolean),
          url,
        ].join("\n"),
      })),
    change,
    submit,
  };
}
