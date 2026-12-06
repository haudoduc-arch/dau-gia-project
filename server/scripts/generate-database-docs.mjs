/**
 * Tạo Markdown và Word chỉ gồm ERD, mô tả bảng và trường từ PostgreSQL; không kèm SQL.
 */
import fs from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { format, resolveConfig } from "prettier";
import { pool } from "../src/config/database.js";
import { readSchema, columnType } from "./docs/schema.mjs";
import { renderErd } from "./docs/erd.mjs";
import { writeDatabaseWord } from "./docs/word.mjs";
import { fieldKey } from "./docs/table-fields.mjs";
import { tables, tableOrder, describeColumn } from "./docs/table-descriptions.mjs";

const docsDirectory = new URL("../../Docs/", import.meta.url);
const cell = (value) => String(value).replaceAll("|", "\\|").replace(/\r?\n/g, " ");

/** Giải thích mục đích bảng, toàn bộ trường và ý nghĩa khóa bằng ngôn ngữ dễ đọc. */
function renderTable(table, index) {
  const meta = tables[table.name];
  const primary = table.constraints.find((c) => c.contype === "p");
  let text = `
<a id="table-${table.name}"></a>

## ${index + 1}. ${meta.label} — \`${table.name}\`

${meta.purpose}

**Khóa chính:** ${primary.columns.map((name) => "`" + name + "`").join(" + ")}.

| Trường | Kiểu dữ liệu | Khóa / liên kết | Có thể trống? | Ý nghĩa |
| --- | --- | --- | --- | --- |
`;
  for (const column of table.columns) {
    text += `| ${column.column_name} | ${columnType(column)} | ${cell(fieldKey(table, column.column_name))} | ${column.is_nullable === "YES" ? "Có" : "Không"} | ${cell(describeColumn(table.name, column.column_name))} |\n`;
  }
  if (meta.notes?.length) {
    text += "\n**Giải thích trạng thái và cách sử dụng:**\n\n";
    text += meta.notes.map((note) => "- " + note).join("\n") + "\n";
  }
  return text;
}

try {
  const schema = await readSchema(pool);
  if (schema.tables.length !== tableOrder.length || schema.tables.some((t) => !tables[t.name])) {
    throw new Error("Schema có thay đổi. Bổ sung mô tả bảng trước khi xuất tài liệu.");
  }
  const image = await renderErd(schema, new URL("assets/", docsDirectory));
  const fieldCount = schema.tables.reduce((sum, table) => sum + table.columns.length, 0);
  const wordFile = new URL("04-CO-SO-DU-LIEU.docx", docsDirectory);
  await writeDatabaseWord(
    schema,
    await fs.readFile(new URL("assets/erd.png", docsDirectory)),
    wordFile,
  );

  let out = `# Cơ sở dữ liệu và sơ đồ ERD

Tài liệu gồm sơ đồ quan hệ, mục đích từng bảng và chi tiết toàn bộ trường dữ liệu của hệ thống Found.

**${schema.tables.length} bảng · ${fieldCount} trường · ${image.relationCount} quan hệ khóa ngoại.**

[Tải bản Word đầy đủ](./04-CO-SO-DU-LIEU.docx) · [Mở ảnh PNG chất lượng cao](./assets/erd.png) · [Mở ảnh SVG để phóng to](./assets/erd.svg)

## Sơ đồ quan hệ giữa các bảng

![ERD của hệ thống Found](./assets/erd.png)

Sơ đồ hiển thị khóa và một số trường chính. Bố cục được thu gọn khoảng cách giữa các bảng; ảnh không có tiêu đề để dễ chèn vào báo cáo. Phần chi tiết bên dưới liệt kê đầy đủ mọi trường.

**Cách đọc:** PK là khóa chính; FK là trường liên kết sang bảng khác; UNIQUE là giá trị không được trùng. “Có thể trống” nghĩa là bản ghi có thể chưa có thông tin ở trường đó. Tiền được lưu bằng số nguyên VND.

**Ký hiệu quan hệ trên sơ đồ:** vòng tròn là có thể không có; vạch là một; chân quạ là nhiều. Màu tiêu đề bảng phân biệt các nhóm tài khoản, sản phẩm, đấu giá, tiền/đơn hàng và nạp tiền. Xem cột “Khóa / liên kết” bên dưới để biết chính xác trường được tham chiếu.

## Danh sách bảng

| Bảng | Nội dung |
| --- | --- |
`;
  for (const name of tableOrder) {
    out += `| [${name}](#table-${name}) | ${tables[name].label} |\n`;
  }
  for (const [index, name] of tableOrder.entries()) {
    out += renderTable(
      schema.tables.find((table) => table.name === name),
      index,
    );
  }

  const destination = new URL("04-CO-SO-DU-LIEU.md", docsDirectory);
  await fs.writeFile(
    destination,
    await format(out, {
      ...(await resolveConfig(fileURLToPath(destination))),
      parser: "markdown",
    }),
  );
  console.log(
    `Đã tạo Word/Markdown: ${schema.tables.length} bảng, ${fieldCount} trường và ${image.relationCount} quan hệ; không kèm SQL.`,
  );
} finally {
  await pool.end();
}
