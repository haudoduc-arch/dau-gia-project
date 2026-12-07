/**
 * Nhận dữ liệu và trả HTTP cho thông tin, ảnh và quyền chỉnh sửa sản phẩm; việc kiểm quyền được
 * thực hiện tại route.
 */
import {
  createSellerProduct,
  getActiveProductById,
  getActiveProducts,
  updateSellerProduct,
} from "../services/product.service.js";
import { sendError, sendInternalError } from "../utils/api-response.js";
import { isUuid, parsePagination } from "../utils/request-validation.js";

const SORT_FIELDS = new Set(["createdAt", "name"]);
const SORT_ORDERS = new Set(["asc", "desc"]);
const MAX_SEARCH_LENGTH = 200;

const requireAuthenticatedUser = (req, res) => {
  // Auth middleware is expected to attach the authenticated database user as req.user.
  if (!isUuid(req.user?.id)) {
    sendError(res, 401, "UNAUTHORIZED", "Authentication is required.");
    return null;
  }
  return { id: req.user.id, role: req.user.role };
};

const isHttpUrl = (value) => {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password;
  } catch {
    return false;
  }
};

const parseProductInput = (body, { isCreate }) => {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Request body must be a JSON object." };
  }

  const data = {};
  if (isCreate || body.qualityRequested !== undefined) {
    if (body.qualityRequested !== undefined && typeof body.qualityRequested !== "boolean")
      return { error: "qualityRequested must be boolean." };
    data.qualityRequested = body.qualityRequested ?? false;
  }
  if (isCreate || body.name !== undefined) {
    if (typeof body.name !== "string" || !body.name.trim() || body.name.trim().length > 200) {
      return { error: "name must be a non-empty string of at most 200 characters." };
    }
    data.name = body.name.trim();
  }

  if (isCreate || body.condition !== undefined) {
    if (
      typeof body.condition !== "string" ||
      !body.condition.trim() ||
      body.condition.trim().length > 100
    ) {
      return { error: "condition must be a non-empty string of at most 100 characters." };
    }
    data.condition = body.condition.trim();
  }

  if (isCreate || body.categoryId !== undefined) {
    if (!isUuid(body.categoryId)) return { error: "categoryId must be a valid UUID." };
    data.categoryId = body.categoryId;
  }

  if (isCreate || body.description !== undefined) {
    if (
      body.description !== undefined &&
      body.description !== null &&
      typeof body.description !== "string"
    ) {
      return { error: "description must be a string or null." };
    }
    data.description = body.description?.trim() || null;
  }

  if (isCreate || body.imageUrls !== undefined) {
    const imageUrls = body.imageUrls === undefined && isCreate ? [] : body.imageUrls;
    if (
      !Array.isArray(imageUrls) ||
      imageUrls.some((url) => typeof url !== "string" || !isHttpUrl(url.trim()))
    ) {
      return { error: "imageUrls must be an array of valid HTTP or HTTPS URLs." };
    }
    data.imageUrls = imageUrls.map((url) => url.trim());
  }

  if (!isCreate && Object.keys(data).length === 0) {
    return { error: "At least one editable product field must be provided." };
  }

  return { data };
};

const sendProductMutationError = (res, error) => {
  if (error === "CATEGORY_NOT_FOUND") {
    return sendError(res, 404, "CATEGORY_NOT_FOUND", "Category not found.");
  }
  if (error === "PRODUCT_NOT_FOUND") {
    return sendError(res, 404, "PRODUCT_NOT_FOUND", "Product not found.");
  }
  if (error === "FORBIDDEN") {
    return sendError(res, 403, "FORBIDDEN", "You cannot modify this product.");
  }
  if (error === "PRODUCT_LOCKED_BY_AUCTION") {
    return sendError(
      res,
      409,
      "PRODUCT_LOCKED_BY_AUCTION",
      "Product cannot be changed after an auction is scheduled or bids are placed.",
    );
  }
  return null;
};

const parseProductFilters = (query) => {
  const pagination = parsePagination(query);
  if (pagination.error) return pagination;

  let categoryId;
  if (query.categoryId !== undefined) {
    if (!isUuid(query.categoryId)) {
      const error = "categoryId must be a valid UUID.";
      return { error, details: { categoryId: error } };
    }
    categoryId = query.categoryId;
  }

  let search;
  if (query.search !== undefined) {
    if (typeof query.search !== "string" || query.search.length > MAX_SEARCH_LENGTH) {
      const error = `search must be a string of at most ${MAX_SEARCH_LENGTH} characters.`;
      return { error, details: { search: error } };
    }
    search = query.search.trim() || undefined;
  }

  const sortBy = query.sortBy === undefined ? "createdAt" : query.sortBy;
  if (typeof sortBy !== "string" || !SORT_FIELDS.has(sortBy)) {
    const error = `sortBy must be one of: ${[...SORT_FIELDS].join(", ")}.`;
    return { error, details: { sortBy: error } };
  }

  const order = query.order === undefined ? "desc" : query.order;
  if (typeof order !== "string" || !SORT_ORDERS.has(order)) {
    const error = "order must be either asc or desc.";
    return { error, details: { order: error } };
  }

  if (query.qualityOnly !== undefined && !["true", "false"].includes(query.qualityOnly))
    return { error: "qualityOnly must be true or false." };
  return {
    ...pagination,
    categoryId,
    search,
    sortBy,
    order,
    qualityOnly: query.qualityOnly === "true",
  };
};

/**
 * GET /api/products: Tra cứu sản phẩm theo API quản lý sản phẩm gốc.
 * Quyền: Không cần đăng nhập.
 */
export const getProducts = async (req, res) => {
  const filters = parseProductFilters(req.query);
  if (filters.error) {
    return sendError(res, 400, "BAD_REQUEST", filters.error, filters.details);
  }

  try {
    const result = await getActiveProducts(filters);
    return res.status(200).json({ success: true, data: result });
  } catch (error) {
    return sendInternalError(res, error, "list products");
  }
};

/**
 * GET /api/products/:productId: Xem sản phẩm theo mã sản phẩm, khác với mã phiên đấu giá.
 * Quyền: Không cần đăng nhập.
 */
export const getProductById = async (req, res) => {
  const { productId } = req.params;
  if (!isUuid(productId)) {
    return sendError(res, 400, "BAD_REQUEST", "productId must be a valid UUID.", {
      productId: "Invalid UUID format.",
    });
  }

  try {
    const product = await getActiveProductById(productId);
    if (!product) {
      return sendError(res, 404, "PRODUCT_NOT_FOUND", "Product not found.");
    }

    return res.status(200).json({ success: true, data: product });
  } catch (error) {
    return sendInternalError(res, error, "get product");
  }
};

/**
 * POST /api/products: Tạo riêng sản phẩm theo API gốc trước khi tạo phiên bằng productId.
 * Quyền: Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu.
 */
export const createProduct = async (req, res) => {
  const user = requireAuthenticatedUser(req, res);
  if (!user) return;

  const input = parseProductInput(req.body, { isCreate: true });
  if (input.error) {
    return sendError(res, 400, "BAD_REQUEST", input.error, { body: input.error });
  }

  try {
    const result = await createSellerProduct(user.id, input.data);
    const mutationError = sendProductMutationError(res, result.error);
    if (mutationError) return mutationError;
    return res.status(201).json({ success: true, data: result.product });
  } catch (error) {
    return sendInternalError(res, error, "create product");
  }
};

/**
 * PATCH /api/products/:productId: Sửa sản phẩm nếu có quyền và không bị khóa bởi phiên liên quan.
 * Quyền: Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu.
 */
export const updateProduct = async (req, res) => {
  const user = requireAuthenticatedUser(req, res);
  if (!user) return;

  const { productId } = req.params;
  if (!isUuid(productId)) {
    return sendError(res, 400, "BAD_REQUEST", "productId must be a valid UUID.", {
      productId: "Invalid UUID format.",
    });
  }

  const input = parseProductInput(req.body, { isCreate: false });
  if (input.error) {
    return sendError(res, 400, "BAD_REQUEST", input.error, { body: input.error });
  }

  try {
    const result = await updateSellerProduct(productId, user, input.data);
    const mutationError = sendProductMutationError(res, result.error);
    if (mutationError) return mutationError;
    return res.status(200).json({ success: true, data: result.product });
  } catch (error) {
    return sendInternalError(res, error, "update product");
  }
};
