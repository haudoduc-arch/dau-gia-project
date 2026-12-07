/**
 * Điều phối nghiệp vụ thông tin, ảnh và quyền chỉnh sửa sản phẩm; giao việc đọc/ghi DB cho
 * repository.
 */
import {
  countActiveProducts,
  findActiveProductById,
  findActiveProductCategory,
  findActiveProducts,
  findProductForUpdate,
  insertProduct,
  updateProductRecord,
} from "../repositories/product.repository.js";

export const getActiveProducts = async ({
  page,
  limit,
  categoryId,
  search,
  sortBy,
  order,
  qualityOnly,
}) => {
  const skip = (page - 1) * limit;
  const filters = { categoryId, search, qualityOnly };
  const [items, total] = await Promise.all([
    findActiveProducts({ ...filters, skip, take: limit, sortBy, order }),
    countActiveProducts(filters),
  ]);

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

export const getActiveProductById = (productId) => findActiveProductById(productId);

export const createSellerProduct = async (sellerId, input) => {
  const category = await findActiveProductCategory(input.categoryId);
  if (!category) return { error: "CATEGORY_NOT_FOUND" };

  const product = await insertProduct({ ...input, sellerId });
  return { product };
};

/**
 * Kiểm quyền sửa sản phẩm và các phiên liên quan trước khi ghi thay đổi.
 */
export const updateSellerProduct = async (productId, user, updates) => {
  const existing = await findProductForUpdate(productId);
  if (!existing) return { error: "PRODUCT_NOT_FOUND" };

  const isAdmin = user.role === "ADMIN";
  if (!isAdmin && existing.sellerId !== user.id) return { error: "FORBIDDEN" };

  const hasLiveAuction = existing.auctions.some(
    ({ status, _count }) => status === "SCHEDULED" || status === "ACTIVE" || _count.bids > 0,
  );
  if (hasLiveAuction) return { error: "PRODUCT_LOCKED_BY_AUCTION" };

  if (updates.categoryId !== undefined) {
    const category = await findActiveProductCategory(updates.categoryId);
    if (!category) return { error: "CATEGORY_NOT_FOUND" };
  }

  const product = await updateProductRecord(productId, updates);
  return { product };
};
