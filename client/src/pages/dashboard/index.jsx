/**
 * Ghép hook và component riêng để dựng trang hồ sơ/quản trị.
 */
import DashboardSidebar from "./components/DashboardSidebar.jsx";
import DashboardDialogs from "./components/DashboardDialogs.jsx";
import { Link } from "react-router-dom";
import { ErrorState, Loading } from "../../components/ui/index.js";
import AuctionResults from "./components/AuctionResults.jsx";
import AdminTopups from "./components/AdminTopups.jsx";
import OverviewTab from "./components/OverviewTab.jsx";
import AccountTab from "./components/AccountTab.jsx";
import WalletTab from "./components/WalletTab.jsx";
import ParticipationsTab from "./components/ParticipationsTab.jsx";
import SellingTab from "./components/SellingTab.jsx";
import OrdersTab from "./components/OrdersTab.jsx";
import BidHistoryTab from "./components/BidHistoryTab.jsx";
import SavedTab from "./components/SavedTab.jsx";
import ModerationTab from "./components/ModerationTab.jsx";
import { useDashboard } from "./hooks/useDashboard.js";

export default function Dashboard({ user, onProfileSaved, onSignOut, onSave }) {
  const {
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
  } = useDashboard({ user, onProfileSaved });
  return (
    <div className="found-page found-dashboard">
      <div className="found-page-heading">
        <div>
          <div className="eyebrow">GÓC NHỎ CỦA BẠN</div>
          <h1>
            Chào {user.fullName}
            <span className="title-period">.</span>
          </h1>
          <p>Những món đồ, những phiên đấu giá và mọi giao dịch của bạn.</p>
        </div>
        <Link to="/create-auction" className="found-button">
          Đăng sản phẩm
        </Link>
      </div>
      <div className="found-dashboard-layout">
        <DashboardSidebar
          user={user}
          tabs={tabs}
          tab={tab}
          setParams={setParams}
          pending={pending}
          onSignOut={onSignOut}
        />
        <section
          className="found-dashboard-content"
          aria-label={tabs.find(([id]) => id === tab)?.[1]}
        >
          {user.role !== "ADMIN" && !user.verified && (
            <div className="found-notice" role="status">
              <div>
                <strong>Bước 2: Chờ quản trị viên xác minh</strong>
                <p>
                  {user.emailVerified
                    ? "Email đã xác thực. Quản trị viên cần duyệt tài khoản trước khi đăng bán, đặt cọc, trả giá hoặc thanh toán."
                    : "Vui lòng hoàn tất email và chờ quản trị viên xác minh tài khoản."}
                </p>
              </div>
            </div>
          )}
          {error && <ErrorState message={error} onRetry={refresh} />}
          {!data ? (
            <Loading />
          ) : (
            <>
              {tab === "overview" && (
                <OverviewTab
                  user={user}
                  setParams={setParams}
                  data={data}

                  open={open}
                  pending={pending}
                />
              )}
              {tab === "account" && (
                <AccountTab
                  user={user}
                  onProfileSaved={onProfileSaved}
                  busy={busy}
                  fullName={fullName}
                  setFullName={setFullName}
                  saveProfile={saveProfile}
                  remindersEnabled={remindersEnabled}
                  setRemindersEnabled={setRemindersEnabled}
                />
              )}
              {tab === "wallet" && (
                <WalletTab
                  data={data}

                  refresh={refresh}
                  open={open}
                />
              )}
              {tab === "participations" && <ParticipationsTab data={data} open={open} />}
              {tab === "selling" && <SellingTab data={data} open={open} />}
              {tab === "orders" && (
                <OrdersTab user={user} data={data} open={open} refresh={refresh} />
              )}
              {tab === "bids" && <BidHistoryTab data={data} />}
              {tab === "saved" && (
                <SavedTab onSave={onSave} data={data} refresh={refresh} open={open} />
              )}
              {tab === "results" && <AuctionResults />}
              {tab === "topups" && <AdminTopups />}
              {tab === "admin" && (
                <ModerationTab
                  user={user}
                  data={data}

                  open={open}
                />
              )}
            </>
          )}
        </section>
      </div>
      <DashboardDialogs
        dialog={dialog}
        busy={busy}
        setDialog={setDialog}
        topup={topup}
        amount={amount}
        setAmount={setAmount}
        data={data}
        act={act}
        reason={reason}
        setReason={setReason}
      />
    </div>
  );
}
