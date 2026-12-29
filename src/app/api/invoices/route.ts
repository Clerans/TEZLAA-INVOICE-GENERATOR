import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateInvoiceTotals } from "@/lib/calculations";
import { allocateNextInvoiceNumber, generateDraftCode } from "@/lib/invoice-numbering";

const invoiceItemSchema = z.object({
  productId: z.string().optional().nullable(),
  description: z.string().min(1, "Item description is required"),
  quantity: z.coerce.number().int().min(1, "Quantity must be at least 1"),
  unitPrice: z.coerce.number().min(0, "Unit price must be >= 0"),
});

const createInvoiceSchema = z.object({
  customerId: z.string().min(1, "Customer is required"),
  issueDate: z.string().min(1, "Issue date is required"),
  dueDate: z.string().optional().nullable(),
  billingAddress: z.string().min(1, "Billing address is required"),
  deliveryAddress: z.string().min(1, "Delivery address is required"),
  discountType: z.enum(["NONE", "FIXED", "PERCENTAGE"]).default("NONE"),
  discountValue: z.coerce.number().min(0).default(0),
  taxRate: z.coerce.number().min(0).default(0),
  deliveryCharge: z.coerce.number().min(0).default(0),
  notes: z.string().optional().nullable(),
  showSignature: z.boolean().default(true),
  action: z.enum(["DRAFT", "FINALIZE"]).default("DRAFT"),
  items: z.array(invoiceItemSchema).min(1, "At least one item is required"),
});

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.trim() ?? "";
  const status = searchParams.get("status")?.trim() ?? "";

  const invoices = await prisma.invoice.findMany({
    where: {
      AND: [
        status && status !== "ALL" ? { status: status as never } : {},
        q
          ? {
              OR: [
                { invoiceNumber: { contains: q, mode: "insensitive" } },
                { draftCode: { contains: q, mode: "insensitive" } },
                { customerNameSnapshot: { contains: q, mode: "insensitive" } },
              ],
            }
          : {},
      ],
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    invoices: invoices.map((inv) => ({
      ...inv,
      subtotal: Number(inv.subtotal).toFixed(2),
      discountAmount: Number(inv.discountAmount).toFixed(2),
      taxAmount: Number(inv.taxAmount).toFixed(2),
      deliveryCharge: Number(inv.deliveryCharge).toFixed(2),
      grandTotal: Number(inv.grandTotal).toFixed(2),
      paidAmount: Number(inv.paidAmount).toFixed(2),
    })),
  });
}

export async function POST(req: Request) {
  try {
    const session = await auth();
    const body = await req.json();
    const parsed = createInvoiceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid invoice data" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const customer = await prisma.customer.findUnique({
      where: { id: data.customerId },
    });
    if (!customer) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }

    const totals = calculateInvoiceTotals({
      items: data.items,
      discountType: data.discountType,
      discountValue: data.discountValue,
      taxRate: data.taxRate,
      deliveryCharge: data.deliveryCharge,
    });

    const company = await prisma.company.findFirst({
      include: { bankAccounts: { where: { isDefault: true } } },
    });

    const invoice = await prisma.$transaction(async (tx) => {
      const invoiceNumber =
        data.action === "FINALIZE" ? await allocateNextInvoiceNumber(tx) : null;

      return tx.invoice.create({
        data: {
          invoiceNumber,
          draftCode: generateDraftCode(),
          status: data.action === "FINALIZE" ? "ISSUED" : "DRAFT",
          issueDate: new Date(data.issueDate),
          dueDate: data.dueDate ? new Date(data.dueDate) : null,
          customerId: customer.id,
          createdById: session?.user?.id || null,
          customerNameSnapshot: customer.companyName,
          billingAddressSnapshot: data.billingAddress,
          deliveryAddressSnapshot: data.deliveryAddress,
          companySnapshot: company
            ? {
                name: company.name,
                addressLine1: company.addressLine1,
                addressLine2: company.addressLine2,
                city: company.city,
                phone: company.phone,
                email: company.email,
                logoUrl: company.logoUrl,
                signatureUrl: company.signatureUrl,
              }
            : undefined,
          bankSnapshot: company?.bankAccounts?.[0]
            ? {
                bankName: company.bankAccounts[0].bankName,
                branchName: company.bankAccounts[0].branchName,
                accountName: company.bankAccounts[0].accountName,
                accountNumber: company.bankAccounts[0].accountNumber,
              }
            : undefined,
          discountType: data.discountType,
          discountValue: data.discountValue.toFixed(2),
          discountAmount: totals.discountAmount,
          taxRate: data.taxRate.toFixed(2),
          taxAmount: totals.taxAmount,
          deliveryCharge: totals.deliveryCharge,
          totalQuantity: totals.totalQuantity,
          subtotal: totals.subtotal,
          grandTotal: totals.grandTotal,
          notes: data.notes || null,
          showSignature: data.showSignature,
          finalizedAt: data.action === "FINALIZE" ? new Date() : null,
          items: {
            create: data.items.map((item, idx) => ({
              productId: item.productId || null,
              sortOrder: idx,
              description: item.description,
              quantity: totals.items[idx].quantity,
              unitPrice: totals.items[idx].unitPrice,
              lineTotal: totals.items[idx].lineTotal,
            })),
          },
        },
        include: { items: { orderBy: { sortOrder: "asc" } } },
      });
    });

    return NextResponse.json({ invoice }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save invoice";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
