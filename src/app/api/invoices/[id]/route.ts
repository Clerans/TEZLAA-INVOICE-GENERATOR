import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { calculateInvoiceTotals } from "@/lib/calculations";
import { allocateNextInvoiceNumber, generateDraftCode } from "@/lib/invoice-numbering";

const updateInvoiceSchema = z.object({
  customerId: z.string().min(1),
  issueDate: z.string().min(1),
  dueDate: z.string().optional().nullable(),
  billingAddress: z.string().min(1),
  deliveryAddress: z.string().min(1),
  discountType: z.enum(["NONE", "FIXED", "PERCENTAGE"]).default("NONE"),
  discountValue: z.coerce.number().min(0).default(0),
  taxRate: z.coerce.number().min(0).default(0),
  deliveryCharge: z.coerce.number().min(0).default(0),
  notes: z.string().optional().nullable(),
  showSignature: z.boolean().default(true),
  action: z.enum(["DRAFT", "FINALIZE"]).default("DRAFT"),
  items: z
    .array(
      z.object({
        productId: z.string().optional().nullable(),
        description: z.string().min(1),
        quantity: z.coerce.number().int().min(1),
        unitPrice: z.coerce.number().min(0),
      })
    )
    .min(1),
});

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const invoice = await prisma.invoice.findUnique({
    where: { id },
    include: {
      customer: { include: { addresses: true } },
      items: { orderBy: { sortOrder: "asc" } },
    },
  });

  if (!invoice) {
    return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
  }

  return NextResponse.json({ invoice });
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const existing = await prisma.invoice.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }
    if (existing.status !== "DRAFT") {
      return NextResponse.json(
        { error: "Issued invoices cannot be silently modified. Duplicate it to create a new invoice." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = updateInvoiceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid invoice data" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const customer = await prisma.customer.findUnique({ where: { id: data.customerId } });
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

    const updated = await prisma.$transaction(async (tx) => {
      const invoiceNumber =
        data.action === "FINALIZE" ? await allocateNextInvoiceNumber(tx) : null;

      await tx.invoiceItem.deleteMany({ where: { invoiceId: id } });

      return tx.invoice.update({
        where: { id },
        data: {
          invoiceNumber,
          status: data.action === "FINALIZE" ? "ISSUED" : "DRAFT",
          issueDate: new Date(data.issueDate),
          dueDate: data.dueDate ? new Date(data.dueDate) : null,
          customerId: customer.id,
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

    return NextResponse.json({ invoice: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update invoice";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const source = await prisma.invoice.findUnique({
    where: { id },
    include: { items: { orderBy: { sortOrder: "asc" } } },
  });
  if (!source) {
    return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
  }

  const copy = await prisma.invoice.create({
    data: {
      invoiceNumber: null,
      draftCode: generateDraftCode(),
      status: "DRAFT",
      issueDate: new Date(),
      dueDate: source.dueDate,
      customerId: source.customerId,
      customerNameSnapshot: source.customerNameSnapshot,
      billingAddressSnapshot: source.billingAddressSnapshot,
      deliveryAddressSnapshot: source.deliveryAddressSnapshot,
      companySnapshot: source.companySnapshot ?? undefined,
      bankSnapshot: source.bankSnapshot ?? undefined,
      discountType: source.discountType,
      discountValue: source.discountValue,
      discountAmount: source.discountAmount,
      taxRate: source.taxRate,
      taxAmount: source.taxAmount,
      deliveryCharge: source.deliveryCharge,
      totalQuantity: source.totalQuantity,
      subtotal: source.subtotal,
      grandTotal: source.grandTotal,
      notes: source.notes,
      showSignature: source.showSignature,
      items: {
        create: source.items.map((item) => ({
          productId: item.productId,
          sortOrder: item.sortOrder,
          description: item.description,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          lineTotal: item.lineTotal,
        })),
      },
    },
  });

  return NextResponse.json({ invoice: copy }, { status: 201 });
}
