import { describe, it, expect } from "vitest";
import fs from "fs/promises";
import path from "path";
import { renderToBuffer } from "@react-pdf/renderer";
import { calculateInvoiceTotals } from "@/lib/calculations";
import { formatInvoiceNumber } from "@/lib/invoice-numbering";
import { buildPdfFilename } from "@/lib/utils";
import { normalizeSriLankanPhone } from "@/lib/sms/notify";
import { generateSixDigitOtp, hashOtp } from "@/lib/otp";
import { InvoicePdfDocument } from "@/lib/pdf/InvoiceDocument";

describe("calculateInvoiceTotals", () => {
  it("calculates Cake Board 150 x 122.00 = 18300.00 and exact grand total 347580.00", () => {
    const result = calculateInvoiceTotals({
      items: [
        { quantity: 150, unitPrice: 122.0 },
        { quantity: 18, unitPrice: 100.0 },
        { quantity: 6000, unitPrice: 54.58 },
      ],
    });
    expect(result.items[0].lineTotal).toBe("18300.00");
    expect(result.totalQuantity).toBe(6168);
    expect(result.grandTotal).toBe("347580.00");
  });

  it("handles floating-point edge cases cleanly using Decimal.js", () => {
    const result = calculateInvoiceTotals({
      items: [
        { quantity: 3, unitPrice: 36.08 },
        { quantity: 7, unitPrice: 16.52 },
      ],
      discountType: "PERCENTAGE",
      discountValue: 10,
      taxRate: 15,
      deliveryCharge: 500,
    });
    // 3*36.08 = 108.24, 7*16.52 = 115.64 -> subtotal = 223.88
    expect(result.subtotal).toBe("223.88");
    // 10% discount = 22.39 -> taxable = 201.49
    expect(result.discountAmount).toBe("22.39");
    expect(result.taxableAmount).toBe("201.49");
    // 15% tax = 30.22 -> grandTotal = 201.49 + 30.22 + 500 = 731.71
    expect(result.taxAmount).toBe("30.22");
    expect(result.grandTotal).toBe("731.71");
  });

  it("rejects negative unit prices", () => {
    expect(() =>
      calculateInvoiceTotals({
        items: [{ quantity: 1, unitPrice: -10 }],
      })
    ).toThrow();
  });
});

describe("Invoice numbering & PDF filename", () => {
  it("formats sequential invoice numbers with 4-digit padding", () => {
    expect(formatInvoiceNumber("TEZ/INV/", 1, 4)).toBe("TEZ/INV/0001");
    expect(formatInvoiceNumber("TEZ/INV/", 42, 4)).toBe("TEZ/INV/0042");
  });

  it("formats PDF filename matching TEZ-INV-0001_BOXY-LK_2026-11-23.pdf", () => {
    expect(buildPdfFilename("TEZ/INV/0001", "BOXY.LK PVT LTD", "2026-11-23")).toBe(
      "TEZ-INV-0001_BOXY-LK_2026-11-23.pdf"
    );
  });
});

describe("Notify.lk phone normalization & OTP hashing", () => {
  it("normalizes Sri Lankan mobile numbers to 947XXXXXXXX", () => {
    expect(normalizeSriLankanPhone("0771234567")).toBe("94771234567");
    expect(normalizeSriLankanPhone("+94 77 123 4567")).toBe("94771234567");
    expect(normalizeSriLankanPhone("771234567")).toBe("94771234567");
  });

  it("throws on invalid mobile numbers", () => {
    expect(() => normalizeSriLankanPhone("12345")).toThrow();
  });

  it("generates 6-digit OTP and deterministic HMAC hash", () => {
    const otp = generateSixDigitOtp();
    expect(otp).toMatch(/^\d{6}$/);
    expect(hashOtp("94771234567", otp)).toBe(hashOtp("94771234567", otp));
  });
});

describe("React-PDF A4 export", () => {
  it("renders a valid non-empty PDF buffer with TEZLAA PNG logo", async () => {
    const logoBuf = await fs.readFile(path.join(process.cwd(), "public/brand/tezlaa-logo.png"));
    const logoDataUri = `data:image/png;base64,${logoBuf.toString("base64")}`;

    const buf = await renderToBuffer(
      InvoicePdfDocument({
        data: {
          invoiceNumber: "TEZ/INV/0001",
          status: "ISSUED",
          issueDate: "2026-12-29",
          dueDate: null,
          customerName: "BOXY.LK PVT LTD",
          billingAddress: "Colombo 03",
          deliveryAddress: "Colombo 03",
          company: {
            name: "TEZLAA GLOBAL VENTURES (PVT) LTD",
            addressLine1: "Colombo",
            phone: "+94 77 000 0000",
            email: "info@tezlaa.lk",
            logoDataUri,
          },
          bank: {
            bankName: "Commercial Bank",
            accountName: "TEZLAA GLOBAL VENTURES (PVT) LTD",
            accountNumber: "1234567890",
          },
          items: [
            {
              description: "Cake Board 11.5 × 11.5",
              quantity: 150,
              unitPrice: "122.00",
              lineTotal: "18300.00",
            },
          ],
          totalQuantity: 150,
          subtotal: "18300.00",
          discountAmount: "0.00",
          taxRate: "0.00",
          taxAmount: "0.00",
          deliveryCharge: "0.00",
          grandTotal: "18300.00",
          notes: "Thank you",
          showSignature: true,
        },
      })
    );

    expect(buf.byteLength).toBeGreaterThan(1000);
    expect(buf.subarray(0, 4).toString("utf8")).toBe("%PDF");
  });
});
