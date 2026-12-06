/**
 * Hiển thị thanh điều hướng, chọn ngôn ngữ và nút tài khoản; nhận dữ liệu và callback từ module sở
 * hữu.
 */
import { Link } from "react-router-dom";
import { supportedLanguages } from "../../shared/i18n/index.js";
import NotificationCenter from "../../features/notifications/components/NotificationCenter.jsx";
import { Symbol } from "../../components/ui/index.js";

export default function SiteHeader({
  navigate,
  location,
  user,
  savedIds,
  savedOnly,
  menu,
  setMenu,
  language,
  setLanguage,
  t,
  favorites,
}) {
  return (
    <header className="site-header">
      <Link aria-label={t.home} className="wordmark" to="/">
        found<span className="wordmark-period">.</span>
        <span className="wordmark-caption">{t.tagline}</span>
      </Link>
      <nav
        id="main-navigation"
        className={`main-nav ${menu ? "nav-open" : ""}`}
        aria-label={t.mainNavigation}
      >
        <Link
          className={`nav-link ${location.pathname === "/" && !["#how-it-works", "#community"].includes(location.hash) ? "nav-link-active" : ""}`}
          to="/#auctions"
        >
          {t.explore}
        </Link>
        <Link
          className={`nav-link ${location.pathname === "/" && location.hash === "#how-it-works" ? "nav-link-active" : ""}`}
          to="/#how-it-works"
        >
          {t.howItWorks}
        </Link>
        <Link
          className={`nav-link ${location.pathname === "/" && location.hash === "#community" ? "nav-link-active" : ""}`}
          to="/#community"
        >
          {t.community}
        </Link>
        <Link className="nav-link mobile-create-link" to="/create-auction">
          {t.createAuction}
        </Link>
      </nav>
      <div className="header-actions">
        <label className="language-control">
          <span className="sr-only">Ngôn ngữ</span>
          <select
            aria-label="Ngôn ngữ"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
          >
            {supportedLanguages.map((l) => (
              <option key={l.code} value={l.code}>
                {l.nativeLabel}
              </option>
            ))}
          </select>
        </label>
        <button
          className={`icon-button ${savedOnly ? "is-active" : ""}`}
          aria-label="Sản phẩm đã lưu"
          onClick={favorites}
        >
          <Symbol name="heart" />
          {savedIds.length > 0 && <span className="icon-count">{savedIds.length}</span>}
        </button>
        {user && <NotificationCenter key={user.id} />}
        <Link className="header-create-link" to="/create-auction">
          {t.createAuction}
        </Link>
        <button
          className={user ? "avatar-button" : "header-signin-button"}
          aria-label={user ? "Mở tài khoản" : "Đăng nhập"}
          onClick={() =>
            navigate(user ? "/profile" : "/login", {
              state: { from: location.pathname + location.search },
            })
          }
        >
          {user ? user.fullName.slice(0, 2).toUpperCase() : t.signIn}
        </button>
        <button
          className="mobile-menu-button"
          aria-label={menu ? "Đóng menu" : "Mở menu"}
          aria-controls="main-navigation"
          aria-expanded={menu}
          onClick={() => setMenu(!menu)}
        >
          <Symbol name={menu ? "close" : "menu"} />
        </button>
      </div>
    </header>
  );
}
