/** Khởi động bộ Docker local: migration, seed chỉ khi chưa có tài khoản, sau đó mở API/Socket.IO. */
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { isLocalSeedTarget } from "./seed-target.mjs";

if (process.env.LOCAL_DOCKER_SETUP !== "true" || !isLocalSeedTarget())
  throw new Error("Lệnh này chỉ dành cho bộ Docker local. Chạy npm start ở môi trường khác.");
if (!process.env.SEED_PASSWORD || process.env.SEED_PASSWORD.length < 12)
  throw new Error("LOCAL_SEED_PASSWORD cần ít nhất 12 ký tự.");

/** Chạy từng bước theo thứ tự; không mở API nếu migration hoặc seed thất bại. */
async function run(script, args = []) {
  const filename = fileURLToPath(new URL(script, import.meta.url));
  await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [filename, ...args], { stdio: "inherit" });
    child.once("error", reject);
    child.once("exit", (code, signal) =>
      code === 0
        ? resolve()
        : reject(new Error(`Bước chuẩn bị ${script} thất bại: ${signal || code}.`)),
    );
  });
}

await run("../node_modules/prisma/build/index.js", [
  "migrate",
  "deploy",
  "--config",
  "prisma7.config.ts",
]);
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
let empty;
try {
  await db.connect();
  empty = !(await db.query("SELECT EXISTS(SELECT 1 FROM users) AS populated")).rows[0].populated;
} finally {
  await db.end();
}
if (empty) {
  await run("./seed.mjs");
  await run("./seed-demo.mjs");
} else {
  console.log("DB đã có tài khoản: giữ dữ liệu, bỏ qua seed tự động.");
}
await import("./start.mjs");
