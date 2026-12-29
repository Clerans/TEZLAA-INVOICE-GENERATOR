import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { AppShell } from "@/components/AppShell";
import { InvoiceEditor } from "@/components/InvoiceEditor";

export default async function EditInvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const invoice = await prisma.invoice.findUnique({
    where: { id },
    include: { items: { orderBy: { sortOrder: "asc" } } },
  });

  if (!invoice) notFound();

  return (
    <AppShell>
      <div className="max-w-[1440px] mx-auto">
        <InvoiceEditor
          initial={{
            id: invoice.id,
            invoiceNumber: invoice.invoiceNumber,
            draftCode: invoice.draftCode,
            status: invoice.status,
            customerId: invoice.customerId,
            issueDate: invoice.issueDate.toISOString().slice(0, 10),
            dueDate: invoice.dueDate ? invoice.dueDate.toISOString().slice(0, 10) : "",
            billingAddress: invoice.billingAddressSnapshot,
            deliveryAddress: invoice.deliveryAddressSnapshot,
            discountType: invoice.discountType,
            discountValue: Number(invoice.discountValue).toString(),
            taxRate: Number(invoice.taxRate).toString(),
            deliveryCharge: Number(invoice.deliveryCharge).toString(),
            notes: invoice.notes ?? "",
            showSignature: invoice.showSignature,
            items: invoice.items.map((it) => ({
              productId: it.productId,
              description: it.description,
              quantity: it.quantity,
              unitPrice: Number(it.unitPrice).toFixed(2),
            })),
          }}
        />
      </div>
    </AppShell>
  );
}
