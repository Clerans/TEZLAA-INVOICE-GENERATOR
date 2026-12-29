import fs from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { prisma } from "@/lib/prisma";
import { buildPdfFilename } from "@/lib/utils";
import { InvoicePdfDocument } from "@/lib/pdf/InvoiceDocument";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function loadPublicImageAsDataUri(publicPath?: string | null): Promise<string | null> {
  if (!publicPath) return null;
  if (publicPath.startsWith("data:")) return publicPath;
  if (publicPath.startsWith("/")) {
    const abs = path.join(process.cwd(), "public", publicPath);
    try {
      const buf = await fs.readFile(abs);
      if (publicPath.endsWith(".png")) {
        return `data:image/png;base64,${buf.toString("base64")}`;
      }
      if (publicPath.endsWith(".jpg") || publicPath.endsWith(".jpeg")) {
        return `data:image/jpeg;base64,${buf.toString("base64")}`;
      }
    } catch {
      return null;
    }
  }
  return null;
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
  const invoice = await prisma.invoice.findUnique({
    where: { id },
    include: { items: { orderBy: { sortOrder: "asc" } } },
  });

  if (!invoice) {
    return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
  }

  const companyFallback = await prisma.company.findFirst({
    include: { bankAccounts: { where: { isDefault: true } } },
  });

  const companySnap = (invoice.companySnapshot as Record<string, string | null> | null) ?? {};
  const bankSnap = (invoice.bankSnapshot as Record<string, string | null> | null) ?? {};

  const logoDataUri = await loadPublicImageAsDataUri(
    companySnap.logoUrl ?? companyFallback?.logoUrl
  );
  const signatureDataUri = await loadPublicImageAsDataUri(
    companySnap.signatureUrl ?? companyFallback?.signatureUrl
  );

  const invNum = invoice.invoiceNumber ?? invoice.draftCode;
  const pdfBuffer = await renderToBuffer(
    InvoicePdfDocument({
      data: {
        invoiceNumber: invNum,
        status: invoice.status,
        issueDate: invoice.issueDate.toISOString().slice(0, 10),
        dueDate: invoice.dueDate ? invoice.dueDate.toISOString().slice(0, 10) : null,
        customerName: invoice.customerNameSnapshot,
        billingAddress: invoice.billingAddressSnapshot,
        deliveryAddress: invoice.deliveryAddressSnapshot,
        company: {
          name: companySnap.name ?? companyFallback?.name ?? "TEZLAA GLOBAL VENTURES (PVT) LTD",
          addressLine1: companySnap.addressLine1 ?? companyFallback?.addressLine1,
          addressLine2: companySnap.addressLine2 ?? companyFallback?.addressLine2,
          city: companySnap.city ?? companyFallback?.city,
          phone: companySnap.phone ?? companyFallback?.phone,
          email: companySnap.email ?? companyFallback?.email,
          logoDataUri,
          signatureDataUri,
        },
        bank: {
          bankName: bankSnap.bankName ?? companyFallback?.bankAccounts?.[0]?.bankName,
          branchName: bankSnap.branchName ?? companyFallback?.bankAccounts?.[0]?.branchName,
          accountName: bankSnap.accountName ?? companyFallback?.bankAccounts?.[0]?.accountName,
          accountNumber:
            bankSnap.accountNumber ?? companyFallback?.bankAccounts?.[0]?.accountNumber,
        },
        items: invoice.items.map((item) => ({
          description: item.description,
          quantity: item.quantity,
          unitPrice: Number(item.unitPrice).toFixed(2),
          lineTotal: Number(item.lineTotal).toFixed(2),
        })),
        totalQuantity: invoice.totalQuantity,
        subtotal: Number(invoice.subtotal).toFixed(2),
        discountAmount: Number(invoice.discountAmount).toFixed(2),
        taxRate: Number(invoice.taxRate).toFixed(2),
        taxAmount: Number(invoice.taxAmount).toFixed(2),
        deliveryCharge: Number(invoice.deliveryCharge).toFixed(2),
        grandTotal: Number(invoice.grandTotal).toFixed(2),
        notes: invoice.notes,
        showSignature: invoice.showSignature,
      },
    })
  );

  const filename = buildPdfFilename(invNum, invoice.customerNameSnapshot, invoice.issueDate);

  // Persist generated PDF locally for finalized invoices when running outside Vercel serverless
  if (invoice.status !== "DRAFT" && process.env.VERCEL !== "1") {
    const storageDir = path.resolve(process.cwd(), process.env.PDF_STORAGE_DIR || "./storage/pdfs");
    await fs.mkdir(storageDir, { recursive: true });
    const filePath = path.join(storageDir, filename);
    await fs.writeFile(filePath, pdfBuffer);
    await prisma.invoiceFile.create({
      data: {
        invoiceId: invoice.id,
        fileName: filename,
        storagePath: filePath,
        sizeBytes: pdfBuffer.byteLength,
      },
    });
  }

  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
  } catch (err) {
    console.error("PDF generation failed:", err);
    const message = err instanceof Error ? err.message : "Failed to generate PDF";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
