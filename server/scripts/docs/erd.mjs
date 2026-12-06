/**
 * Vẽ ERD từ khóa ngoại thực tế; xuất SVG và PNG có thể đưa vào báo cáo.
 */
import fs from "node:fs/promises";
import { instance } from "@viz-js/viz";
import { Resvg } from "@resvg/resvg-js";
import { tables as descriptions, tableOrder } from "./table-descriptions.mjs";

const escape = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const colors = {
  "Tài khoản": "#dae9f4",
  "Sản phẩm": "#e9e4f4",
  "Đấu giá": "#daebe2",
  "Tiền và đơn hàng": "#f5e7d1",
  "Nạp tiền": "#f5dddd",
};

/**
 * Dùng khóa ngoại và khóa duy nhất để chọn ký hiệu một/một hoặc một/nhiều.
 */
export async function renderErd(schema, assetsDirectory) {
  const nodes = [],
    edges = [];
  for (const name of tableOrder) {
    const table = schema.tables.find((t) => t.name === name),
      meta = descriptions[name];
    if (!table) throw new Error("Không tìm thấy bảng " + name);
    const primary = table.constraints.find((c) => c.contype === "p")?.columns || [];
    const foreign = table.constraints.filter((c) => c.contype === "f");
    const fields = [
      ...new Set([...primary, ...foreign.flatMap((c) => c.columns), ...(meta.important || [])]),
    ];
    const rows = fields
      .map((field) => {
        const badges = [
          primary.includes(field) && "PK",
          foreign.some((c) => c.columns.includes(field)) && "FK",
        ]
          .filter(Boolean)
          .join(", ");
        return `<TR><TD ALIGN="LEFT" PORT="${field}"><FONT COLOR="#66736c">${badges || "·"}</FONT>  ${escape(field)}</TD></TR>`;
      })
      .join("");
    nodes.push(
      `"${name}" [label=<<TABLE BORDER="1" COLOR="#82988d" CELLBORDER="0" CELLSPACING="0" CELLPADDING="4"><TR><TD PORT="heading" BGCOLOR="${colors[meta.group]}"><B>${name}</B><BR/><FONT POINT-SIZE="11">${escape(meta.label)}</FONT></TD></TR>${rows}</TABLE>>];`,
    );
    for (const fk of foreign) {
      const unique = table.constraints.some(
        (c) =>
          ["p", "u"].includes(c.contype) &&
          c.columns.length === fk.columns.length &&
          c.columns.every((x) => fk.columns.includes(x)),
      );
      const nullable = fk.columns.some(
        (field) => table.columns.find((c) => c.column_name === field).is_nullable === "YES",
      );
      edges.push(
        `"${fk.referenced_table}":"${fk.referenced_columns[0]}" -> "${name}":"${fk.columns[0]}" [dir=both,arrowtail=${nullable ? "odottee" : "teetee"},arrowhead=${unique ? "teeodot" : "crowodot"},tooltip="${escape(name + "." + fk.columns.join(",") + " → " + fk.referenced_table + "." + fk.referenced_columns.join(","))}"];`,
      );
    }
  }
  // Thu khoảng trống giữa bảng và lề ảnh; tiêu đề/chú giải đặt trong docs để dễ chèn báo cáo.
  const dot = `digraph auction_erd {
    graph [rankdir=LR,bgcolor="white",pad="0.08",nodesep="0.12",ranksep="0.26",splines=polyline,overlap=false,fontname="Arial"];
    node [shape=plain,fontname="Arial",fontsize=12];
    edge [color="#6d8278",penwidth=1.2,arrowsize=0.8];
    ${nodes.join("\n")}
    ${edges.join("\n")}
  }`;
  const viz = await instance();
  const svg = viz.renderString(dot, { format: "svg", engine: "dot" });
  const renderer = new Resvg(svg, {
    background: "white",
    fitTo: { mode: "width", value: 4600 },
    font: { loadSystemFonts: true, defaultFontFamily: "Arial" },
  });
  await fs.mkdir(assetsDirectory, { recursive: true });
  await fs.writeFile(new URL("erd.svg", assetsDirectory), svg);
  await fs.writeFile(new URL("erd.png", assetsDirectory), renderer.render().asPng());
  await fs.writeFile(new URL("erd.dot", assetsDirectory), dot);
  return { tableCount: nodes.length, relationCount: edges.length };
}
