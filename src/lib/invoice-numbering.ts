import type { Prisma } from "@prisma/client";

export function formatInvoiceNumber(prefix: string, seqNumber: number, padding = 4): string {
  return `${prefix}${String(seqNumber).padStart(padding, "0")}`;
}

export function generateDraftCode(): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `DRAFT-${Date.now().toString(36).toUpperCase()}-${rand}`;
}

/**
 * Atomically allocates the next sequential final invoice number (e.g. TEZ/INV/0001).
 * Must be called inside a Prisma $transaction when finalizing an invoice.
 */
export async function allocateNextInvoiceNumber(
  tx: Prisma.TransactionClient,
  prefix = "TEZ/INV/"
): Promise<string> {
  const existing = await tx.invoiceSequence.findUnique({
    where: { prefix },
  });

  if (!existing) {
    const created = await tx.invoiceSequence.create({
      data: {
        prefix,
        nextNumber: 2,
        padding: 4,
      },
    });
    return formatInvoiceNumber(created.prefix, 1, created.padding);
  }

  const updated = await tx.invoiceSequence.update({
    where: { prefix },
    data: {
      nextNumber: { increment: 1 },
    },
  });

  const assignedNumber = updated.nextNumber - 1;
  return formatInvoiceNumber(updated.prefix, assignedNumber, updated.padding);
}
