/**
 * Ghép layout và chọn màn hình tương ứng với đường dẫn đang mở.
 */
import { Link } from "react-router-dom";
import { lazy, Suspense } from "react";
import { AuthDialog } from "../pages/auth/index.js";
import { Loading } from "../components/ui/index.js";
import ProductDetail from "../pages/product-detail/index.jsx";
import PasswordRecovery from "../pages/password-recovery/index.jsx";
import Dashboard from "../pages/dashboard/index.jsx";
const PaymentConfirmation = lazy(() => import("../pages/payment-confirmation/index.jsx"));
import CreateAuction from "../pages/create-auction/index.jsx";
import SiteHeader from "./components/SiteHeader.jsx";
import SiteFooter from "./components/SiteFooter.jsx";
import HomePage from "../pages/home/index.jsx";
import { useApplication } from "./hooks/useApplication.js";

export default function Application() {
  const {
    navigate,
    location,
    user,
    ready,
    savedIds,
    savedOnly,
    setSavedOnly,
    menu,
    setMenu,
    language,
    setLanguage,
    t,
    userId,
    authMode,
    path,
    product,
    isProfile,
    isCreate,
    save,
    authenticated,
    logout,
    profileSaved,
    favorites,
  } = useApplication();
  return (
    <div
      className="site-shell min-h-screen"
      onClick={(event) => {
        if (event.target.closest("a")) setMenu(false);
      }}
    >
      <div className="announcement-bar">
        <span>{t.announcement}</span>
        <span className="announcement-divider">·</span>
        <span>Đấu giá trực tiếp · cập nhật từng lượt trả giá</span>
      </div>
      <SiteHeader
        navigate={navigate}
        location={location}
        user={user}
        savedIds={savedIds}
        savedOnly={savedOnly}
        menu={menu}
        setMenu={setMenu}
        language={language}
        setLanguage={setLanguage}
        t={t}
        favorites={favorites}
      />
      <main className="w-full">
        {!ready && (isProfile || isCreate) ? (
          <Loading />
        ) : path === "/payment-confirmation" ||
          (path === "/reset-password" &&
            new URLSearchParams(location.search).get("mode") === "signIn") ? (
          <Suspense fallback={<Loading />}>
            <PaymentConfirmation
              key={location.key + (user?.id || "guest")}
              user={user}
              ready={ready}
              raw={authMode ? location.state?.from : location.pathname + location.search}
            />
          </Suspense>
        ) : ["/forgot-password", "/reset-password"].includes(path) ? (
          <PasswordRecovery key={path} mode={path === "/forgot-password" ? "forgot" : "reset"} />
        ) : isProfile ? (
          user && (
            <Dashboard
              key={user.id}
              user={user}
              onProfileSaved={profileSaved}
              onSignOut={logout}
              onSave={save}
            />
          )
        ) : isCreate ? (
          user && <CreateAuction key={location.search} user={user} />
        ) : product ? (
          <ProductDetail
            key={product[1] + (userId || "guest")}
            id={product[1]}
            user={user}
            saved={savedIds.includes(product[1])}
            onSave={save}
          />
        ) : path !== "/" ? (
          <div className="found-page">
            <h1>Không tìm thấy trang.</h1>
            <Link className="found-button" to="/">
              Về trang khám phá
            </Link>
          </div>
        ) : (
          <HomePage
            user={user}
            savedIds={savedIds}
            savedOnly={savedOnly}
            setSavedOnly={setSavedOnly}
            t={t}
            userId={userId}
            save={save}
          />
        )}
      </main>
      <SiteFooter t={t} />
      {authMode && (
        <AuthDialog
          key={authMode}
          mode={authMode}
          onClose={() =>
            navigate(!user && (isProfile || isCreate) ? "/" : location.state?.from || "/", {
              replace: true,
            })
          }
          onModeChange={(mode) =>
            navigate("/" + mode, {
              replace: true,
              state: { from: location.state?.from || "/" },
            })
          }
          onSuccess={authenticated}
        />
      )}
    </div>
  );
}
