import jsPDF from "jspdf";
import QRCode from "qrcode";
import { PrintTemplate, PrinterConfig, Sale, Shop } from "@/types";
import { formatCurrency, formatDateTime } from "@/lib/utils";

export function renderSaleHtml(
  sale: Sale,
  shop: Shop,
  template: PrintTemplate,
  qrDataUrl?: string
): string {
  const widthCss =
    template.paperSize === "58mm"
      ? "58mm"
      : template.paperSize === "80mm"
      ? "80mm"
      : template.paperSize === "A4"
      ? "210mm"
      : `${template.widthMm || 80}mm`;

  const currency = shop.billingConfig?.currencySymbol || "₹";

  const blocks = template.elements
    .filter((el) => el.visible)
    .map((el) => {
      const style = `
        font-family: ${el.fontFamily};
        font-size: ${el.fontSize}px;
        font-weight: ${el.fontWeight};
        text-align: ${el.textAlign};
        margin-top: ${el.marginTop}px;
        margin-bottom: ${el.marginBottom}px;
        padding: ${el.padding}px;
        ${el.borderTop ? "border-top: 1px dashed #333;" : ""}
        ${el.borderBottom ? "border-bottom: 1px dashed #333;" : ""}
      `;

      switch (el.type) {
        case "logo":
          return sale.shopSnapshot.logoUrl
            ? `<div style="${style}"><img src="${sale.shopSnapshot.logoUrl}" style="max-height:48px;margin:auto;display:block;" /></div>`
            : "";
        case "shop_name":
          return `<div style="${style}">${sale.shopSnapshot.name}</div>`;
        case "address":
          return `<div style="${style}">${sale.shopSnapshot.address || ""}</div>`;
        case "phone":
          return `<div style="${style}">Ph: ${sale.shopSnapshot.phone || ""}</div>`;
        case "gst_number":
          return sale.shopSnapshot.gstNumber
            ? `<div style="${style}">GSTIN: ${sale.shopSnapshot.gstNumber}</div>`
            : "";
        case "invoice_number":
          return `<div style="${style}">Invoice: ${sale.invoiceNumber}</div>`;
        case "date":
          return `<div style="${style}">Date: ${formatDateTime(sale.createdAt)}</div>`;
        case "customer_info":
          return `<div style="${style}">Customer: ${sale.customerName}${
            sale.customerPhone ? ` (${sale.customerPhone})` : ""
          }</div>`;
        case "product_table":
          return `
            <table style="width:100%;border-collapse:collapse;${style}">
              <thead>
                <tr style="border-bottom:1px solid #444;">
                  <th style="text-align:left;padding:3px 0;">Item</th>
                  <th style="text-align:center;padding:3px 0;">Qty</th>
                  <th style="text-align:right;padding:3px 0;">Rate</th>
                  <th style="text-align:right;padding:3px 0;">Amt</th>
                </tr>
              </thead>
              <tbody>
                ${sale.items
                  .map(
                    (it) => `
                  <tr>
                    <td style="padding:3px 0;">${it.name}</td>
                    <td style="text-align:center;padding:3px 0;">${it.quantity}</td>
                    <td style="text-align:right;padding:3px 0;">${it.unitPrice.toFixed(2)}</td>
                    <td style="text-align:right;padding:3px 0;">${it.lineTotal.toFixed(2)}</td>
                  </tr>
                `
                  )
                  .join("")}
              </tbody>
            </table>
          `;
        case "subtotal":
          return `<div style="${style}">Subtotal: ${formatCurrency(sale.subtotal, currency)}</div>`;
        case "discount":
          return sale.itemDiscountTotal + sale.invoiceDiscountAmount > 0
            ? `<div style="${style}">Discount: -${formatCurrency(
                sale.itemDiscountTotal + sale.invoiceDiscountAmount,
                currency
              )}</div>`
            : "";
        case "tax":
          return sale.taxTotal > 0
            ? `<div style="${style}">Tax (GST): ${formatCurrency(sale.taxTotal, currency)}</div>`
            : "";
        case "grand_total":
          return `<div style="${style}">TOTAL: ${formatCurrency(sale.grandTotal, currency)}</div>`;
        case "payment_method":
          return `<div style="${style}">Paid via ${sale.paymentMethod.toUpperCase()}</div>`;
        case "qr_code":
          return qrDataUrl
            ? `<div style="${style}"><img src="${qrDataUrl}" style="width:76px;height:76px;margin:auto;display:block;" /></div>`
            : "";
        case "barcode":
          return `<div style="${style};letter-spacing:2px;">*${sale.invoiceNumber}*</div>`;
        case "terms":
          return `<div style="${style}">${el.customText || ""}</div>`;
        case "footer":
          return `<div style="${style}">${
            shop.printerConfig?.footerText || el.customText || "Thank you!"
          }</div>`;
        case "custom_text":
          return `<div style="${style}">${el.customText || ""}</div>`;
        default:
          return "";
      }
    })
    .join("");

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>Invoice ${sale.invoiceNumber}</title>
        <style>
          @page { size: ${widthCss} auto; margin: 4mm; }
          body { width: ${widthCss}; margin: 0 auto; color: #000; background: #fff; }
        </style>
      </head>
      <body>${blocks}</body>
    </html>
  `;
}

export async function printSaleInvoice(
  sale: Sale,
  shop: Shop,
  template: PrintTemplate,
  printerConfig?: PrinterConfig
): Promise<{ success: boolean; error?: string }> {
  try {
    const qrDataUrl = await QRCode.toDataURL(
      `INV:${sale.invoiceNumber}|AMT:${sale.grandTotal}|SHOP:${shop.name}`,
      { width: 120, margin: 1 }
    ).catch(() => undefined);

    const html = renderSaleHtml(sale, shop, template, qrDataUrl);
    const copies = printerConfig?.copies || 1;

    const printWin = window.open("", "_blank", "width=460,height=700");
    if (!printWin) {
      return {
        success: false,
        error: "Popup blocked by browser. Please allow popups or download PDF instead.",
      };
    }

    printWin.document.open();
    printWin.document.write(html);
    printWin.document.close();

    setTimeout(() => {
      for (let i = 0; i < copies; i++) {
        printWin.print();
      }
      printWin.close();
    }, 350);

    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Print failed",
    };
  }
}

export async function downloadSalePdf(sale: Sale, shop: Shop, template: PrintTemplate) {
  const isA4 = template.paperSize === "A4";
  const widthMm = isA4 ? 210 : template.paperSize === "58mm" ? 58 : 80;
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: isA4 ? "a4" : [widthMm, 200],
  });

  const margin = isA4 ? 14 : 4;
  let y = isA4 ? 16 : 8;
  const maxWidth = widthMm - margin * 2;
  const centerX = widthMm / 2;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(isA4 ? 16 : 11);
  doc.text(sale.shopSnapshot.name, centerX, y, { align: "center" });
  y += isA4 ? 6 : 4;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(isA4 ? 9 : 7.5);
  if (sale.shopSnapshot.address) {
    doc.text(sale.shopSnapshot.address, centerX, y, { align: "center", maxWidth });
    y += 4;
  }
  if (sale.shopSnapshot.phone) {
    doc.text(`Ph: ${sale.shopSnapshot.phone}`, centerX, y, { align: "center" });
    y += 4;
  }
  if (sale.shopSnapshot.gstNumber) {
    doc.text(`GSTIN: ${sale.shopSnapshot.gstNumber}`, centerX, y, { align: "center" });
    y += 4;
  }

  doc.line(margin, y, widthMm - margin, y);
  y += 5;

  doc.setFontSize(isA4 ? 10 : 8);
  doc.text(`Invoice: ${sale.invoiceNumber}`, margin, y);
  y += 4;
  doc.text(`Date: ${formatDateTime(sale.createdAt)}`, margin, y);
  y += 4;
  doc.text(`Customer: ${sale.customerName}`, margin, y);
  y += 5;

  doc.line(margin, y, widthMm - margin, y);
  y += 4;

  doc.setFont("helvetica", "bold");
  doc.text("Item", margin, y);
  doc.text("Qty", widthMm - margin - 24, y, { align: "right" });
  doc.text("Total", widthMm - margin, y, { align: "right" });
  y += 3;
  doc.line(margin, y, widthMm - margin, y);
  y += 4;

  doc.setFont("helvetica", "normal");
  for (const item of sale.items) {
    const label = item.name.length > (isA4 ? 42 : 18) ? item.name.slice(0, isA4 ? 40 : 16) + ".." : item.name;
    doc.text(label, margin, y);
    doc.text(String(item.quantity), widthMm - margin - 24, y, { align: "right" });
    doc.text(item.lineTotal.toFixed(2), widthMm - margin, y, { align: "right" });
    y += 4.5;
  }

  y += 2;
  doc.line(margin, y, widthMm - margin, y);
  y += 5;

  const curr = shop.billingConfig?.currencySymbol === "₹" ? "Rs." : shop.billingConfig?.currencySymbol || "Rs.";
  doc.text(`Subtotal: ${curr} ${sale.subtotal.toFixed(2)}`, widthMm - margin, y, { align: "right" });
  y += 4;
  if (sale.taxTotal > 0) {
    doc.text(`Tax: ${curr} ${sale.taxTotal.toFixed(2)}`, widthMm - margin, y, { align: "right" });
    y += 4;
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(isA4 ? 12 : 9.5);
  doc.text(`GRAND TOTAL: ${curr} ${sale.grandTotal.toFixed(2)}`, widthMm - margin, y, { align: "right" });
  y += 6;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(isA4 ? 8.5 : 7);
  doc.text(`Payment: ${sale.paymentMethod.toUpperCase()}`, centerX, y, { align: "center" });
  y += 5;
  doc.text(shop.printerConfig?.footerText || "Thank you for your business!", centerX, y, { align: "center" });

  doc.save(`${sale.invoiceNumber}.pdf`);
}

export function getWebUsbAndSerialSupport() {
  if (typeof navigator === "undefined") {
    return { webUsb: false, webSerial: false };
  }
  return {
    webUsb: "usb" in navigator,
    webSerial: "serial" in navigator,
  };
}
