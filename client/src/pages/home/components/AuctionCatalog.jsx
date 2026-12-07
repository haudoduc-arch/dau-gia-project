/**
 * Hiển thị bộ lọc và danh sách phiên; nhận dữ liệu và callback từ module sở hữu.
 */
import { phaseOf } from "../../../shared/lib/format.js";
import { Empty, ErrorState, Loading, Pagination, Symbol } from "../../../components/ui/index.js";
import NearbyFilter from "./NearbyFilter.jsx";
import AuctionCard from "./AuctionCard.jsx";
import { useCatalog } from "../hooks/useCatalog.js";

export default function AuctionCatalog({ user, savedIds, onSave, savedOnly, setSavedOnly, t }) {
  const {
    filterRevision,
    hasFilters,
    qualityOnly,
    setQualityOnly,
    resetFilters,
    nearby,
    setNearby,
    categories,
    category,
    setCategory,
    status,
    setStatus,
    sort,
    setSort,
    search,
    setSearch,
    page,
    setPage,
    data,
    loading,
    error,
    now,
    load,
    filter,
  } = useCatalog({ user, savedIds, onSave, savedOnly, setSavedOnly, t });
  return (
    <section aria-labelledby="auctions-title" className="marketplace-section" id="auctions">
      <div className="market-heading-row">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-line" />
            PHIÊN ĐẤU GIÁ ĐƯỢC TUYỂN CHỌN
          </div>
          <h2 id="auctions-title">
            {savedOnly ? "Những món đồ đã lưu" : t.marketTitle}
            <span className="title-period">.</span>
          </h2>
          <p className="section-subtitle">
            Tìm món đồ hợp với bạn. Mỗi mức giá đều được xác nhận bởi máy chủ.
          </p>
        </div>
        {savedOnly && (
          <button className="found-link" onClick={() => setSavedOnly(false)}>
            Xem tất cả sản phẩm
          </button>
        )}
      </div>
      <div className="market-layout">
        <aside className="category-sidebar">
          <div className="sidebar-label">DANH MỤC</div>
          <nav className="category-list" aria-label="Danh mục sản phẩm">
            <button
              className={`category-button ${!category ? "category-active" : ""}`}
              aria-current={!category ? "page" : undefined}
              onClick={() => filter(setCategory, "")}
            >
              <span className="category-name">
                <Symbol name="image" size={18} />
                Tất cả sản phẩm
              </span>
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                className={`category-button ${category === c.id ? "category-active" : ""}`}
                aria-current={category === c.id ? "page" : undefined}
                onClick={() => filter(setCategory, c.id)}
              >
                <span className="category-name">{t.categoryNames[c.name] || c.name}</span>
              </button>
            ))}
          </nav>
          <div className="sidebar-note">
            <span className="note-star">✳</span>
            <p>
              Món đồ cũ.
              <br />
              <strong>Một hành trình mới.</strong>
            </p>
          </div>
        </aside>
        <div className="lot-content">
          <div className="market-toolbar">
            <label className="search-field">
              <Symbol name="search" size={18} />
              <input
                aria-label="Tìm sản phẩm"
                type="search"
                placeholder="Tìm món đồ bạn yêu thích…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <label className="found-sort-label">
              Sắp xếp
              <select
                aria-label="Sắp xếp phiên đấu giá"
                value={sort}
                onChange={(e) => filter(setSort, e.target.value)}
              >
                <option value="ending">Sắp kết thúc</option>
                {nearby && <option value="nearest">Gần tôi nhất</option>}
                <option value="newest">Mới đăng</option>
                <option value="price-low">Giá tăng dần</option>
                <option value="price-high">Giá giảm dần</option>
                <option value="bids">Nhiều lượt trả giá</option>
              </select>
            </label>
          </div>
          <label className="catalog-quality-filter">
            <input
              type="checkbox"
              checked={qualityOnly}
              onChange={(e) => filter(setQualityOnly, e.target.checked)}
            />
            Chỉ sản phẩm chất lượng đã xác minh
          </label>
          <NearbyFilter key={filterRevision} value={nearby} onApply={setNearby} />
          {hasFilters && (
            <button className="found-link catalog-clear-filters" onClick={resetFilters}>
              Xóa tất cả bộ lọc
            </button>
          )}
          <div className="found-catalog-filters">
            <div className="found-status-tabs" aria-label="Trạng thái phiên">
              {[
                ["ALL", "Tất cả"],
                ["ACTIVE", "Đang diễn ra"],
                ["SCHEDULED", "Sắp bắt đầu"],
                ["ENDED", "Đã kết thúc"],
              ].map(([id, label]) => (
                <button
                  key={id}
                  className={status === id ? "is-active" : ""}
                  aria-pressed={status === id}
                  onClick={() => filter(setStatus, id)}
                >
                  {label}
                </button>
              ))}
            </div>
            <small className="found-muted">
              {loading ? "Đang cập nhật…" : `${data?.pagination.total || 0} sản phẩm`}
            </small>
          </div>
          {error && <ErrorState message={error} onRetry={load} />}
          {!data && loading ? (
            <Loading label="Đang tìm những món đồ dành cho bạn…" />
          ) : data?.items.length ? (
            <>
              <div className="lot-grid" aria-busy={loading}>
                {data.items.map((a) => {
                  const phase = phaseOf(a, now);
                  return (
                    <AuctionCard
                      key={a.id}
                      savedIds={savedIds}
                      onSave={onSave}
                      t={t}

                      now={now}
                      a={a}
                      phase={phase}
                    />
                  );
                })}
              </div>
              <Pagination
                page={page}
                totalPages={data.pagination.totalPages}
                onChange={(value) => {
                  setPage(value);
                  document.getElementById("auctions")?.scrollIntoView({ behavior: "smooth" });
                }}
              />
            </>
          ) : (
            !loading &&
            !error && (
              <Empty
                title={
                  savedOnly && !hasFilters
                    ? "Bạn chưa lưu món đồ nào"
                    : "Chưa tìm thấy sản phẩm phù hợp"
                }
              >
                {savedOnly && !hasFilters
                  ? "Nhấn trái tim trên một sản phẩm để lưu lại."
                  : "Thử danh mục khác hoặc xóa bộ lọc để khám phá thêm."}
              </Empty>
            )
          )}
        </div>
      </div>
    </section>
  );
}
