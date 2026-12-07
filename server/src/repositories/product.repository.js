/**
 * Đọc/ghi PostgreSQL cho thông tin, ảnh và quyền chỉnh sửa sản phẩm; giữ kiểm tra phụ thuộc dữ
 * liệu ở tầng DB.
 */
import prisma from "../config/prisma.js";
import { findActiveCategoryById } from "./category.repository.js";

// API sản phẩm cũ cũng ẩn nội dung đang chờ duyệt lại; không chỉ ẩn ở màn catalog mới.
const publicListing = {
  OR: [{ auctions: { none: {} } }, { auctions: { some: { approvalStatus: "APPROVED" } } }],
};

const buildWhere = ({ categoryId, search, qualityOnly }) => ({
  status: "ACTIVE",
  category: { isActive: true },
  AND: [publicListing],
  ...(qualityOnly ? { qualityVerified: true } : {}),
  ...(categoryId ? { categoryId } : {}),
  ...(search
    ? {
        OR: [
          { name: { contains: search, mode: "insensitive" } },
          { description: { contains: search, mode: "insensitive" } },
        ],
      }
    : {}),
});

const productSelection = {
  category: {
    select: { id: true, name: true, slug: true },
  },
  seller: {
    select: { id: true, fullName: true, avatarUrl: true },
  },
  images: {
    orderBy: { sortOrder: "asc" },
    select: { id: true, imageUrl: true, sortOrder: true },
  },
};

export const findActiveProducts = ({
  categoryId,
  search,
  skip,
  take,
  sortBy,
  order,
  qualityOnly,
}) =>
  prisma.product.findMany({
    where: buildWhere({ categoryId, search, qualityOnly }),
    include: productSelection,
    orderBy: [{ [sortBy]: order }, { id: "asc" }],
    skip,
    take,
  });

export const countActiveProducts = (filters) =>
  prisma.product.count({ where: buildWhere(filters) });

export const findActiveProductById = (id) =>
  prisma.product.findFirst({
    where: {
      id,
      status: "ACTIVE",
      category: { isActive: true },
      AND: [publicListing],
    },
    include: productSelection,
  });

export const findActiveProductCategory = (categoryId) => findActiveCategoryById(categoryId);

export const insertProduct = ({
  sellerId,
  categoryId,
  name,
  condition,
  description,
  imageUrls,
  qualityRequested = false,
}) =>
  prisma.product.create({
    data: {
      sellerId,
      categoryId,
      name,
      condition,
      description,
      qualityRequested,
      images: {
        create: imageUrls.map((imageUrl, sortOrder) => ({ imageUrl, sortOrder })),
      },
    },
    include: productSelection,
  });

export const findProductForUpdate = (id) =>
  prisma.product.findUnique({
    where: { id },
    select: {
      sellerId: true,
      auctions: {
        select: {
          status: true,
          _count: { select: { bids: true } },
        },
      },
    },
  });

export const updateProductRecord = (id, updates) => {
  const { imageUrls, ...data } = updates;
  // API MVC cũ cũng thu hồi xác minh khi đổi nội dung; client không tự giữ được tick xanh.
  Object.assign(data, {
    qualityVerified: false,
    qualityReviewedAt: null,
    qualityReviewerId: null,
    qualityReviewNote: "",
  });
  if (imageUrls !== undefined) {
    data.images = {
      deleteMany: {},
      create: imageUrls.map((imageUrl, sortOrder) => ({ imageUrl, sortOrder })),
    };
  }

  return prisma.product.update({
    where: { id },
    data,
    include: productSelection,
  });
};
