/**
 * Hiển thị ảnh, mô tả, thông số và quy tắc sản phẩm; nhận dữ liệu và callback từ module sở hữu.
 */
import { useState } from "react";
import ProductImageDialog from "./ProductImageDialog.jsx";
import AuctionRules from "./AuctionRules.jsx";
import { ApprovalMark, Badge, ProductImage } from "../../../components/ui/index.js";

export default function ProductGallery({
  a,
  setImage,
  tab,
  setTab,
  phase,
  gallery,
  selectedImage,
}) {
  const [viewingImage, setViewingImage] = useState(false);
  return (
    <section className="product-gallery" aria-label="Ảnh sản phẩm">
      <div className="product-main-image">
        <ProductImage src={selectedImage} alt={a.name} />
        <button
          type="button"
          className="product-image-expand"
          onClick={() => setViewingImage(true)}
        >
          Phóng to ảnh sản phẩm
        </button>
        <ApprovalMark verified={a.quality_verified} />
        <span className="product-image-badge">
          <Badge status={phase} />
        </span>
      </div>
      {viewingImage && (
        <ProductImageDialog
          name={a.name}
          gallery={gallery}
          selectedImage={selectedImage}
          onSelect={setImage}
          onClose={() => setViewingImage(false)}
        />
      )}
      {gallery.length > 1 && (
        <div className="product-thumbnails">
          {gallery.map((src, index) => (
            <button
              key={src + index}
              className={`product-thumbnail ${selectedImage === src ? "thumbnail-active" : ""}`}
              aria-label={`Xem ảnh sản phẩm ${index + 1}`}
              aria-pressed={selectedImage === src}
              onClick={() => setImage(src)}
            >
              <ProductImage src={src} />
            </button>
          ))}
        </div>
      )}
      <div className="found-product-tabs" role="tablist" aria-label="Thông tin sản phẩm">
        {[
          ["description", "Mô tả"],
          ["specs", "Thông số"],
          ["rules", "Quy tắc phiên"],
        ].map(([key, label]) => (
          <button
            key={key}
            role="tab"
            id={`tab-${key}`}
            aria-controls="product-tab-panel"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </div>
      <section
        className="found-detail-copy"
        id="product-tab-panel"
        role="tabpanel"
        aria-labelledby={`tab-${tab}`}
      >
        {tab === "description" ? (
          <>
            <h2>Câu chuyện của sản phẩm</h2>
            <p>{a.description || "Người bán chưa thêm mô tả."}</p>
            {a.story && <p>{a.story}</p>}
            <h3>Giao nhận</h3>
            <p>
              {a.shipping_info || "Người mua và người bán thỏa thuận giao nhận sau khi thanh toán."}
            </p>
          </>
        ) : tab === "specs" ? (
          <>
            <h2>Thông tin chi tiết</h2>
            <dl className="found-specs">
              {[
                ["Tình trạng", a.condition],
                ["Chất liệu", a.specifications?.material],
                ["Kích thước", a.specifications?.dimensions],
                ["Xuất xứ", a.specifications?.origin],
                ["Phụ kiện kèm theo", a.specifications?.includes],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value || "Chưa cung cấp"}</dd>
                </div>
              ))}
            </dl>
          </>
        ) : (
          <>
            <h2>Trước khi trả giá</h2>
            <AuctionRules auction={a} />
          </>
        )}
      </section>
    </section>
  );
}
