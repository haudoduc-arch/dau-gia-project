/** Xem ảnh lớn ngay trong trang; chuyển ảnh không tải lại dữ liệu hoặc rời phòng đấu giá. */
import { Modal, ProductImage } from "../../../components/ui/index.js";
export default function ProductImageDialog({ name, gallery, selectedImage, onSelect, onClose }) {
  const index = Math.max(0, gallery.indexOf(selectedImage));
  function move(direction) {
    onSelect(gallery[(index + direction + gallery.length) % gallery.length]);
  }
  return (
    <Modal title="Ảnh sản phẩm" wide onClose={onClose}>
      <div className="product-image-viewer">
        <ProductImage src={selectedImage} alt={name} />
      </div>
      <p className="found-muted">{name}</p>
      {gallery.length > 1 && (
        <div className="image-viewer-controls">
          <button className="found-button secondary" type="button" onClick={() => move(-1)}>
            Ảnh trước
          </button>
          <span aria-live="polite">
            {index + 1} / {gallery.length}
          </span>
          <button className="found-button secondary" type="button" onClick={() => move(1)}>
            Ảnh sau
          </button>
        </div>
      )}
    </Modal>
  );
}
