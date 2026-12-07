/**
 * Đồng bộ bộ tài liệu đang dùng từ repo BE sang Docs của repo FE; không chép cấu hình bí mật.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const source = new URL("../../Docs/", import.meta.url);
const destination = process.env.FE_DOCUMENTATION_DIR
  ? path.resolve(process.env.FE_DOCUMENTATION_DIR)
  : fileURLToPath(new URL("../../../../FE/auctionweb123/Docs/", import.meta.url));
if (path.basename(destination).toLowerCase() !== "docs")
  throw new Error("Thư mục đích phải là Docs của repo FE.");
await fs.mkdir(path.join(destination, "assets"), { recursive: true });
for (const name of [
  "README.md",
  "01-TONG-QUAN.md",
  "02-PHAT-TRIEN.md",
  "03-API.md",
  "04-CO-SO-DU-LIEU.md",
  "04-CO-SO-DU-LIEU.docx",
  "05-CAI-DAT-MAY-MOI.md",
  "06-DAU-GIA-REALTIME-VA-DONG-THOI.md",
  "07-PHAN-CONG-CONG-VIEC.md",
]) {
  await fs.copyFile(new URL(name, source), path.join(destination, name));
}
for (const name of ["erd.png", "erd.svg", "erd.dot"]) {
  await fs.copyFile(new URL("assets/" + name, source), path.join(destination, "assets", name));
}
console.log("Đã đồng bộ tài liệu, bản Word và ảnh ERD sang " + destination);
