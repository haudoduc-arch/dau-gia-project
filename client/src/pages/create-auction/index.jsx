/**
 * Ghép hook và component riêng để dựng trang đăng bán.
 */
import EmailVerificationRequired from "../../components/ui/EmailVerificationRequired.jsx";
import ProductFields from "./components/ProductFields.jsx";
import DeliveryFields from "./components/DeliveryFields.jsx";
import AuctionSettings from "./components/AuctionSettings.jsx";
import { Link } from "react-router-dom";
import { ErrorState, Loading } from "../../components/ui/index.js";
import ListingReview from "./components/ListingReview.jsx";
import ListingGuide from "./components/ListingGuide.jsx";
import { useCreateAuction } from "./hooks/useCreateAuction.js";

export default function CreateAuction({ user }) {
  if (!user?.emailVerified || (user.role !== "ADMIN" && !user.verified))
    return (
      <div className="found-page">
        <h1>Đăng sản phẩm</h1>
        <EmailVerificationRequired user={user} action="đăng hoặc gửi duyệt sản phẩm" />
      </div>
    );
  return <VerifiedCreateAuction />;
}

function VerifiedCreateAuction() {
  const {
    editing,
    categories,
    error,
    busy,
    step,
    setStep,
    form,
    load,
    imageUrls,
    change,
    submit,
    uploading,
    setUploading,
    addImage,
  } = useCreateAuction();
  if (!categories)
    return error ? (
      <div className="found-page">
        <ErrorState message={error} onRetry={load} />
      </div>
    ) : (
      <Loading />
    );
  return (
    <div className="found-page found-create-page">
      <div className="found-page-heading">
        <div>
          <div className="eyebrow">MỘT CÂU CHUYỆN MỚI</div>
          <h1>
            {editing ? "Chỉnh sửa sản phẩm & phiên" : "Trao món đồ một cơ hội"}
            <span className="title-period">.</span>
          </h1>
          <p>Giới thiệu sản phẩm, đặt quy tắc và để những người trân trọng nó tìm thấy bạn.</p>
        </div>
        <Link className="found-link" to="/profile?tab=selling">
          Các phiên của tôi
        </Link>
      </div>
      {editing && (
        <p className="found-notice">
          Bạn đang chỉnh sửa phiên. Lưu thay đổi sẽ đưa sản phẩm về chờ quản trị viên duyệt lại;
          lịch và giá cũ được thay bằng thông tin bạn xác nhận.
        </p>
      )}
      <div className="found-step-indicator">
        <span className={step === 1 ? "is-active" : ""}>1. Thông tin sản phẩm</span>
        <span className={step === 2 ? "is-active" : ""}>2. Xem lại & gửi duyệt</span>
      </div>
      <p className="found-notice">
        Phí sàn người bán: 5% giá thắng, chỉ thu khi giao dịch hoàn tất và người mua xác nhận nhận
        hàng. Tiền thực nhận bằng giá thắng trừ phí sàn (làm tròn đến 1₫). Người mua không trả thêm
        phí này.
      </p>
      <form className="found-create-layout found-form" onSubmit={submit}>
        <div>
          {step === 1 ? (
            <>
              <ProductFields categories={categories} form={form} change={change} />
              <DeliveryFields
                form={form}
                change={change}
                imageUrls={imageUrls}
                onUploaded={addImage}
                onBusyChange={setUploading}
                uploading={uploading}
              />
              <AuctionSettings form={form} change={change} />
            </>
          ) : (
            <ListingReview categories={categories} form={form} imageUrls={imageUrls} />
          )}
          {error && (
            <p className="found-field-error" role="alert">
              {error}
            </p>
          )}
          <div className="found-actions">
            {step === 2 && (
              <button
                type="button"
                className="found-button secondary"
                disabled={busy}
                onClick={() => setStep(1)}
              >
                Chỉnh sửa thông tin
              </button>
            )}
            <button className="found-button" disabled={busy || uploading || !categories.length}>
              {busy
                ? "Đang gửi…"
                : step === 1
                  ? "Xem lại phiên đấu giá"
                  : "Gửi duyệt phiên đấu giá"}
            </button>
          </div>
        </div>
        <ListingGuide />
      </form>
    </div>
  );
}
