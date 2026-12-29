import { AppShell } from "@/components/AppShell";
import { InvoiceEditor } from "@/components/InvoiceEditor";

export default function NewInvoicePage() {
  return (
    <AppShell>
      <div className="max-w-[1440px] mx-auto">
        <InvoiceEditor />
      </div>
    </AppShell>
  );
}
