/** Upload ảnh máy tính lên kho Cloudinary qua API; giữ ảnh thành công và cho thử lại ảnh lỗi. */
import { useState, useRef, useEffect } from "react";
import { listingApi } from "../api.js";
import { useNotify } from "../../../features/notifications/notification-context.js";
export default function ImageUploader({ count, onUploaded, onBusyChange }) {
  const [uploading, setUploading] = useState(false);
  const [config, setConfig] = useState(null),
    [items, setItems] = useState([]);
  const lock = useRef(false),
    mounted = useRef(true),
    notify = useNotify();
  useEffect(() => {
    mounted.current = true;
    listingApi
      .uploadConfig()
      .then((value) => {
        if (mounted.current) setConfig(value);
      })
      .catch(() => {
        if (mounted.current) setConfig({ enabled: false });
      });
    return () => {
      mounted.current = false;
    };
  }, []);
  async function upload(file) {
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 5 * 1024 * 1024
    )
      throw new Error("Chỉ chọn ảnh JPG, PNG, WebP tối đa 5 MB.");
    return listingApi.uploadImage(file);
  }
  /** Khóa lượt chọn và tải tuần tự để không vượt giới hạn; chỉ thêm URL của ảnh đã tải thành công. */
  async function choose(event) {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (lock.current || !files.length) return;
    if (files.length + count > 8) {
      notify({ type: "error", message: "Mỗi sản phẩm có tối đa 8 ảnh." });
      return;
    }
    lock.current = true;
    setUploading(true);
    onBusyChange(true);
    setItems(files.map((file) => ({ name: file.name, state: "waiting" })));
    try {
      for (let i = 0; i < files.length; i++) {
        if (!mounted.current) break;
        setItems((list) =>
          list.map((item, index) => (index === i ? { ...item, state: "uploading" } : item)),
        );
        try {
          const url = await upload(files[i]);
          if (!mounted.current) break;
          onUploaded(url);
          setItems((list) =>
            list.map((item, index) => (index === i ? { ...item, state: "done" } : item)),
          );
        } catch (error) {
          if (mounted.current)
            setItems((list) =>
              list.map((item, index) =>
                index === i ? { ...item, state: "error", error: error.message } : item,
              ),
            );
        }
      }
    } finally {
      lock.current = false;
      if (mounted.current) setUploading(false);
      onBusyChange(false);
    }
  }
  return (
    <div className="image-uploader">
      <label>
        Ảnh từ máy tính
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          disabled={!config?.enabled || uploading || count >= 8}
          onChange={choose}
        />
      </label>
      <small className="found-muted">JPG, PNG, WebP · tối đa 5 MB/ảnh · tổng cộng 8 ảnh.</small>
      {config && !config.enabled && (
        <p role="status" className="found-muted">
          Tính năng tải ảnh đang tạm thời chưa sẵn sàng. Vui lòng thử lại sau.
        </p>
      )}
      <ul className="upload-status" aria-live="polite">
        {items.map((item, i) => (
          <li key={i}>
            {item.name}:{" "}
            {item.state === "done"
              ? "Đã tải"
              : item.state === "error"
                ? item.error
                : item.state === "uploading"
                  ? "Đang tải…"
                  : "Đang chờ"}
          </li>
        ))}
      </ul>
    </div>
  );
}
