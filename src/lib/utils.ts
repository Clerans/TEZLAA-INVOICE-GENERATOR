import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatLkr(value: number | string): string {
  const num = typeof value === "string" ? Number(value) : value;
  if (!Number.isFinite(num)) return "Rs. 0.00";
  return `Rs. ${num.toLocaleString("en-LK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatNumber(value: number | string): string {
  const num = typeof value === "string" ? Number(value) : value;
  if (!Number.isFinite(num)) return "0.00";
  return num.toLocaleString("en-LK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function buildPdfFilename(
  invoiceNumber: string,
  customerName: string,
  issueDate: Date | string
): string {
  const safeInv = invoiceNumber.replace(/\//g, "-").replace(/[^A-Za-z0-9-_]/g, "");
  const safeCust = customerName
    .trim()
    .replace(/\b(PVT|LTD|LIMITED|INC|LLC)\b/gi, "")
    .trim()
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toUpperCase() || "CUSTOMER";
  const d = typeof issueDate === "string" ? new Date(issueDate) : issueDate;
  const datePart = Number.isNaN(d.getTime())
    ? new Date().toISOString().slice(0, 10)
    : d.toISOString().slice(0, 10);
  return `${safeInv}_${safeCust}_${datePart}.pdf`;
}
