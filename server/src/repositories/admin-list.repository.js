/** Danh sách quản trị lấy cùng snapshot cho tổng và dữ liệu, không giới hạn ở 100 bản ghi mới nhất. */
import { one, transaction } from "../config/database.js";
import { selectAuction } from "./catalog.repository.js";

export async function adminList(kind, input) {
  return transaction(async (db) => {
    await db.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY");
    const users = kind === "users";
    const args = [`%${input.search}%`, input.filter];
    const where = users
      ? `(u.email ILIKE $1 OR u.full_name ILIKE $1) AND ($2='ALL' OR ($2='VERIFIED' AND u.verified) OR ($2='UNVERIFIED' AND NOT u.verified))`
      : `(p.name ILIKE $1 OR s.full_name ILIKE $1 OR s.email ILIKE $1) AND ($2='ALL' OR a.approval_status::text=$2)
         AND ($3='ALL' OR ($3='EXPIRED' AND a.end_time<=now()) OR ($3='ELIGIBLE' AND a.end_time>now() AND a.status<>'CANCELLED'))`;
    if (!users) args.push(input.time);
    const from = users
      ? "FROM users u"
      : "FROM auctions a JOIN products p ON p.id=a.product_id JOIN users s ON s.id=p.seller_id";
    const { total } = await one(db, `SELECT count(*)::int AS total ${from} WHERE ${where}`, args);
    const offset = args.length;
    const select = users
      ? "SELECT u.id,u.email,u.full_name,u.verified,u.email_verified_at,u.email_verification_required,u.status,u.role FROM users u"
      : selectAuction.replace("SELECT a.*", "SELECT (a.end_time<=now()) AS is_expired,a.*");
    const items = (
      await db.query(
        `${select} WHERE ${where} ORDER BY ${users ? "u" : "a"}.created_at DESC,${users ? "u" : "a"}.id LIMIT $${offset + 1} OFFSET $${offset + 2}`,
        [...args, input.limit, (input.page - 1) * input.limit],
      )
    ).rows;
    return {
      items,
      pagination: {
        page: input.page,
        limit: input.limit,
        total,
        totalPages: Math.ceil(total / input.limit),
      },
    };
  });
}
