/** Xuất Word có ảnh ERD và bảng mô tả trường; không đưa lệnh SQL vào tài liệu. */
import fs from "node:fs/promises";
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  HeadingLevel,
  ImageRun,
  Packer,
  PageNumber,
  PageOrientation,
  Paragraph,
  SectionType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import { tables, tableOrder, describeColumn } from "./table-descriptions.mjs";
import { columnType } from "./schema.mjs";
import { fieldKey } from "./table-fields.mjs";

const green = "204C40",
  gray = "53645E";
const paragraph = (text, options = {}) =>
  new Paragraph({
    children: [new TextRun({ text, font: "Times New Roman", size: 24 })],
    spacing: { after: 120, line: 276 },
    ...options,
  });

/** Tạo bảng có dòng tiêu đề lặp khi sang trang và không cắt đôi một hàng dữ liệu. */
function makeTable(headings, rows, widths) {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    columnWidths: widths,
    layout: TableLayoutType.FIXED,
    borders: Object.fromEntries(
      ["top", "bottom", "left", "right", "insideHorizontal", "insideVertical"].map((side) => [
        side,
        { style: BorderStyle.SINGLE, size: 4, color: "CED8D2" },
      ]),
    ),
    rows: [headings, ...rows].map(
      (row, index) =>
        new TableRow({
          tableHeader: index === 0,
          cantSplit: true,
          children: row.map(
            (text, column) =>
              new TableCell({
                width: { size: widths[column], type: WidthType.DXA },
                margins: { top: 70, bottom: 70, left: 90, right: 90 },
                shading: { fill: index === 0 ? green : index % 2 === 0 ? "F1F5F2" : "FFFFFF" },
                children: String(text)
                  .split("\n")
                  .map(
                    (line) =>
                      new Paragraph({
                        spacing: { after: 0, line: 240 },
                        children: [
                          new TextRun({
                            text: line,
                            font: "Times New Roman",
                            size: 22,
                            bold: index === 0,
                            color: index === 0 ? "FFFFFF" : "182A23",
                          }),
                        ],
                      }),
                  ),
              }),
          ),
        }),
    ),
  });
}

function footer() {
  return {
    default: new Footer({
      children: [
        new Paragraph({
          alignment: AlignmentType.RIGHT,
          children: [
            new TextRun({
              text: "Cơ sở dữ liệu Found  •  ",
              font: "Times New Roman",
              size: 20,
              color: gray,
            }),
            new TextRun({
              children: [PageNumber.CURRENT],
              font: "Times New Roman",
              size: 20,
              color: gray,
            }),
          ],
        }),
      ],
    }),
  };
}

/** Dùng khổ lớn cho sơ đồ và A4 ngang cho bảng trường để tên cột dài không bị ép hẹp. */
export async function writeDatabaseWord(schema, image, destination) {
  const relationCount = schema.tables.reduce(
    (n, t) => n + t.constraints.filter((c) => c.contype === "f").length,
    0,
  );
  const fieldCount = schema.tables.reduce((n, t) => n + t.columns.length, 0);
  const ordered = tableOrder.map((name) => schema.tables.find((t) => t.name === name));
  const overview = [
    new Paragraph({
      heading: HeadingLevel.TITLE,
      children: [
        new TextRun({
          text: "CƠ SỞ DỮ LIỆU",
          font: "Times New Roman",
          size: 38,
          bold: true,
          color: green,
        }),
      ],
      spacing: { before: 400, after: 160 },
    }),
    paragraph("HỆ THỐNG SÀN ĐẤU GIÁ TRỰC TUYẾN", { alignment: AlignmentType.CENTER }),
    paragraph("Sơ đồ ERD và chi tiết các bảng, trường dữ liệu"),
    paragraph(
      `${schema.tables.length} bảng • ${fieldCount} trường • ${relationCount} quan hệ khóa ngoại`,
    ),
    paragraph(
      "PK: khóa chính. FK: trường liên kết tới bảng khác. UNIQUE: giá trị không được trùng. “Có thể trống” cho biết trường có thể chưa được điền.",
    ),
    makeTable(
      ["Bảng", "Ý nghĩa"],
      ordered.map((t) => [t.name, tables[t.name].label]),
      [4100, 5538],
    ),
  ];
  const pngWidth = image.readUInt32BE(16),
    pngHeight = image.readUInt32BE(20);
  const landscape = pngWidth > pngHeight;
  const diagramWidth = landscape ? 23811 : 16838,
    diagramHeight = landscape ? 16838 : 23811;
  const maximumWidth = (diagramWidth - 1440) / 15,
    maximumHeight = (diagramHeight - 2800) / 15;
  const scale = Math.min(maximumWidth / pngWidth, maximumHeight / pngHeight);
  const detail = [];
  for (const [index, table] of ordered.entries()) {
    const meta = tables[table.name];
    detail.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        pageBreakBefore: index > 0,
        keepNext: true,
        children: [
          new TextRun({
            text: `${index + 1}. ${meta.label} — ${table.name}`,
            font: "Times New Roman",
            size: 28,
            bold: true,
            color: green,
          }),
        ],
        spacing: { before: 120, after: 120 },
      }),
    );
    detail.push(paragraph(meta.purpose, { keepNext: true }));
    const rows = table.columns.map((c) => [
      c.column_name,
      columnType(c),
      fieldKey(table, c.column_name),
      c.is_nullable === "YES" ? "Có" : "Không",
      describeColumn(table.name, c.column_name),
    ]);
    detail.push(
      makeTable(
        ["Trường", "Kiểu dữ liệu", "Khóa / liên kết", "Có thể trống?", "Ý nghĩa"],
        rows,
        [2500, 2350, 2200, 1050, 7038],
      ),
    );
    if (meta.notes?.length) {
      detail.push(
        paragraph("Giải thích trạng thái và cách sử dụng:", {
          spacing: { before: 160, after: 80 },
          keepNext: true,
        }),
      );
      detail.push(
        ...meta.notes.map((note) => paragraph("• " + note, { spacing: { after: 70, line: 260 } })),
      );
    }
  }
  const doc = new Document({
    creator: "Found",
    title: "Cơ sở dữ liệu Found — ERD và chi tiết bảng",
    description: "Sơ đồ quan hệ, mô tả bảng và toàn bộ trường dữ liệu, không kèm SQL.",
    styles: {
      default: {
        document: {
          run: { font: "Times New Roman", size: 24 },
          paragraph: { spacing: { after: 120, line: 276 } },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 },
            margin: { top: 1000, right: 1134, bottom: 1000, left: 1134 },
          },
        },
        footers: footer(),
        children: overview,
      },
      {
        properties: {
          type: SectionType.NEXT_PAGE,
          page: {
            size: {
              width: 16838,
              height: 23811,
              orientation: landscape ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT,
            },
            margin: { top: 720, right: 720, bottom: 720, left: 720 },
          },
        },
        footers: footer(),
        children: [
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            children: [
              new TextRun({
                text: "SƠ ĐỒ QUAN HỆ DỮ LIỆU",
                bold: true,
                color: green,
                font: "Times New Roman",
                size: 28,
              }),
            ],
            spacing: { after: 100 },
          }),
          paragraph(
            "Sơ đồ thể hiện đầy đủ quan hệ và các trường chính. Phần tiếp theo liệt kê toàn bộ trường của từng bảng.",
          ),
          paragraph(
            "Ký hiệu: PK là khóa chính; FK là khóa ngoại. Vòng tròn: có thể không có; vạch: một; chân quạ: nhiều. Ảnh không gắn tiêu đề để có thể dùng riêng trong báo cáo.",
          ),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new ImageRun({
                type: "png",
                data: image,
                transformation: {
                  width: Math.round(pngWidth * scale),
                  height: Math.round(pngHeight * scale),
                },
                altText: {
                  title: "ERD Found",
                  description: "20 bảng và 28 quan hệ khóa ngoại",
                  name: "erd.png",
                },
              }),
            ],
          }),
        ],
      },
      {
        properties: {
          type: SectionType.NEXT_PAGE,
          page: {
            size: { width: 11906, height: 16838, orientation: PageOrientation.LANDSCAPE },
            margin: { top: 850, right: 850, bottom: 850, left: 850 },
          },
        },
        footers: footer(),
        children: detail,
      },
    ],
  });
  await fs.writeFile(destination, await Packer.toBuffer(doc));
  return { tableCount: ordered.length, fieldCount };
}
