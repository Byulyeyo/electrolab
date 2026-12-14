import { strToU8, zipSync } from "fflate";
// Minimal single-sheet OOXML. Inline text keeps part numbers and leading zeros intact.
export function workbook(rows: string[][]) {
  const root = "http://schemas.openxmlformats.org/",
    ns = root + "spreadsheetml/2006/main",
    rel = root + "officeDocument/2006/relationships";
  const links = (type, target) =>
    strToU8(
      '<Relationships xmlns="' +
        root +
        'package/2006/relationships"><Relationship Id="rId1" Type="' +
        rel +
        "/" +
        type +
        '" Target="' +
        target +
        '"/></Relationships>',
    );
  const escape = (s: string) =>
    s
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
  const data = rows
    .map(
      (row, i) =>
        '<row r="' +
        (i + 1) +
        '">' +
        row
          .map(
            (s, j) =>
              '<c r="' +
              String.fromCharCode(65 + j) +
              (i + 1) +
              '" t="inlineStr"><is><t xml:space="preserve">' +
              escape(s) +
              "</t></is></c>",
          )
          .join("") +
        "</row>",
    )
    .join("");
  return zipSync({
    "[Content_Types].xml": strToU8(
      '<Types xmlns="' +
        root +
        'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    ),
    "_rels/.rels": links("officeDocument", "xl/workbook.xml"),
    "xl/workbook.xml": strToU8(
      '<workbook xmlns="' +
        ns +
        '" xmlns:r="' +
        rel +
        '"><sheets><sheet name="库存" sheetId="1" r:id="rId1"/></sheets></workbook>',
    ),
    "xl/_rels/workbook.xml.rels": links("worksheet", "worksheets/sheet1.xml"),
    "xl/worksheets/sheet1.xml": strToU8(
      '<worksheet xmlns="' +
        ns +
        '"><sheetData>' +
        data +
        "</sheetData></worksheet>",
    ),
  });
}
