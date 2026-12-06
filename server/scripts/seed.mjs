/**
 * Tạo danh mục và tài khoản nền để chạy thử local; mật khẩu lấy từ cấu hình.
 */
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { pool, one, transaction } from "../lib/db.js";
import { hashPassword } from "../lib/auth.js";
import { isLocalSeedTarget } from "./seed-target.mjs";

if (!isLocalSeedTarget()) throw new Error("Seed chỉ chạy DB local.");
const password = process.env.SEED_PASSWORD;
if (!password || password.length < 12)
  throw new Error("Cấu hình SEED_PASSWORD tối thiểu 12 ký tự.");
try {
  await transaction(async (db) => {
    const users = {};
    for (const [name, role] of [
      ["admin", "ADMIN"],
      ["seller", "USER"],
      ["buyer", "USER"],
      ["buyer2", "USER"],
    ]) {
      const u = await one(
        db,
        `INSERT INTO users(id,email,password_hash,full_name,role,verified,updated_at) VALUES(gen_random_uuid(),$1,$2,$3,$4,true,now()) ON CONFLICT(email) DO UPDATE SET password_hash=excluded.password_hash,verified=true RETURNING *`,
        [`${name}@auction.local`, hashPassword(password), name, role],
      );
      users[name] = u;
      await db.query("INSERT INTO wallets(user_id) VALUES($1) ON CONFLICT DO NOTHING", [u.id]);
    }
    const names = [
      "Watches",
      "Art & Prints",
      "Cameras",
      "Jewelry & Style",
      "Home & Design",
      "Collectibles",
    ];
    let category;
    for (const name of names) {
      const c = await one(
        db,
        "INSERT INTO categories(id,name,slug,updated_at) VALUES(gen_random_uuid(),$1,$2,now()) ON CONFLICT(slug) DO UPDATE SET name=excluded.name RETURNING *",
        [name, name.toLowerCase().replace(/[^a-z]+/g, "-")],
      );
      category ??= c;
    }
    if (!(await one(db, "SELECT id FROM products WHERE seller_id=$1 LIMIT 1", [users.seller.id]))) {
      const p = await one(
        db,
        `INSERT INTO products(id,seller_id,category_id,name,condition,description,updated_at) VALUES(gen_random_uuid(),$1,$2,'Đồng hồ cơ cổ điển','Đã qua sử dụng - tốt','Sản phẩm demo cho phiên đấu giá thời gian thực.',now()) RETURNING *`,
        [users.seller.id, category.id],
      );
      await db.query(
        `INSERT INTO product_images(id,product_id,image_url) VALUES(gen_random_uuid(),$1,'https://images.unsplash.com/photo-1523170335258-f5ed11844a49?w=900')`,
        [p.id],
      );
      await db.query(
        `INSERT INTO auctions(id,product_id,starting_price,current_price,custom_increment,deposit_amount,start_time,end_time,approval_status,updated_at) VALUES($1,$2,1000000,1000000,50000,100000,now()-interval '1 minute',now()+interval '7 days','APPROVED',now())`,
        [randomUUID(), p.id],
      );
    }
  });
  console.log(
    "Seed hoàn tất: admin/seller/buyer/buyer2@auction.local. Mật khẩu lấy từ SEED_PASSWORD. Ví ban đầu 0 VND.",
  );
} finally {
  await pool.end();
}
