import React from "react";
import { Document, Page, Text, View, StyleSheet, Image } from "@react-pdf/renderer";

export interface PdfInvoiceData {
  invoiceNumber: string;
  status: string;
  issueDate: string;
  dueDate?: string | null;
  customerName: string;
  billingAddress: string;
  deliveryAddress: string;
  company: {
    name: string;
    addressLine1?: string | null;
    addressLine2?: string | null;
    city?: string | null;
    phone?: string | null;
    email?: string | null;
    logoDataUri?: string | null;
    signatureDataUri?: string | null;
  };
  bank?: {
    bankName?: string;
    branchName?: string | null;
    accountName?: string;
    accountNumber?: string;
  } | null;
  items: Array<{
    description: string;
    quantity: number;
    unitPrice: string;
    lineTotal: string;
  }>;
  totalQuantity: number;
  subtotal: string;
  discountAmount: string;
  taxRate: string;
  taxAmount: string;
  deliveryCharge: string;
  grandTotal: string;
  notes?: string | null;
  showSignature?: boolean;
}

const ORANGE = "#F45121";
const NAVY = "#19202B";
const LIGHT_ORANGE = "#FFF3ED";
const BORDER = "#E2E8F0";

const styles = StyleSheet.create({
  page: {
    paddingTop: 32,
    paddingBottom: 56,
    paddingHorizontal: 32,
    fontFamily: "Helvetica",
    fontSize: 9.5,
    color: NAVY,
    backgroundColor: "#FFFFFF",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingBottom: 14,
    borderBottomWidth: 2,
    borderBottomColor: ORANGE,
    marginBottom: 14,
  },
  companyBlock: {
    width: "58%",
  },
  logo: {
    width: 140,
    height: 38,
    objectFit: "contain",
    marginBottom: 6,
  },
  companyName: {
    fontSize: 13,
    fontFamily: "Helvetica-Bold",
    color: NAVY,
    marginBottom: 2,
  },
  mutedText: {
    fontSize: 8.5,
    color: "#475569",
    lineHeight: 1.35,
  },
  invoiceMeta: {
    width: "38%",
    alignItems: "flex-end",
  },
  invoiceTitle: {
    fontSize: 20,
    fontFamily: "Helvetica-Bold",
    color: ORANGE,
    letterSpacing: 1,
    marginBottom: 4,
  },
  metaRow: {
    fontSize: 9,
    marginBottom: 2,
  },
  metaLabel: {
    fontFamily: "Helvetica-Bold",
    color: NAVY,
  },
  addressRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 14,
    gap: 12,
  },
  addressBox: {
    width: "48.5%",
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 4,
    padding: 8,
  },
  sectionLabel: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: ORANGE,
    textTransform: "uppercase",
    marginBottom: 4,
    letterSpacing: 0.5,
  },
  customerName: {
    fontSize: 10,
    fontFamily: "Helvetica-Bold",
    marginBottom: 2,
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: NAVY,
    color: "#FFFFFF",
    paddingVertical: 7,
    paddingHorizontal: 8,
    fontFamily: "Helvetica-Bold",
    fontSize: 8.5,
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    paddingVertical: 6,
    paddingHorizontal: 8,
    fontSize: 9,
  },
  colNo: { width: "7%" },
  colDesc: { width: "47%" },
  colQty: { width: "12%", textAlign: "right" },
  colPrice: { width: "16%", textAlign: "right" },
  colAmount: { width: "18%", textAlign: "right" },
  bottomSection: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 14,
    gap: 14,
  },
  paymentBox: {
    width: "54%",
    backgroundColor: LIGHT_ORANGE,
    borderWidth: 1,
    borderColor: "#FED7AA",
    borderRadius: 4,
    padding: 10,
  },
  totalsBox: {
    width: "42%",
  },
  totalLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 3,
    fontSize: 9,
  },
  grandTotalBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: ORANGE,
    color: "#FFFFFF",
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 4,
    marginTop: 4,
    fontFamily: "Helvetica-Bold",
    fontSize: 11,
  },
  notesBox: {
    marginTop: 12,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: BORDER,
  },
  footer: {
    position: "absolute",
    bottom: 20,
    left: 32,
    right: 32,
    borderTopWidth: 1,
    borderTopColor: BORDER,
    paddingTop: 6,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    fontSize: 8,
    color: "#64748B",
  },
  signatureBlock: {
    marginTop: 18,
    alignItems: "flex-end",
  },
  signatureImg: {
    width: 110,
    height: 36,
    objectFit: "contain",
    marginBottom: 2,
  },
  signatureLine: {
    width: 140,
    borderTopWidth: 1,
    borderTopColor: NAVY,
    paddingTop: 3,
    textAlign: "center",
    fontSize: 8.5,
  },
});

function fmt(val: string | number): string {
  const n = typeof val === "string" ? Number(val) : val;
  return `Rs. ${n.toLocaleString("en-LK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function InvoicePdfDocument({ data }: { data: PdfInvoiceData }) {
  return (
    <Document title={data.invoiceNumber} author={data.company.name}>
      <Page size="A4" style={styles.page}>
        {/* Header */}
        <View style={styles.header} fixed>
          <View style={styles.companyBlock}>
            {data.company.logoDataUri ? (
              <Image src={data.company.logoDataUri} style={styles.logo} />
            ) : null}
            <Text style={styles.companyName}>{data.company.name}</Text>
            <Text style={styles.mutedText}>
              {[data.company.addressLine1, data.company.addressLine2, data.company.city]
                .filter(Boolean)
                .join(", ")}
            </Text>
            <Text style={styles.mutedText}>
              {[data.company.phone, data.company.email].filter(Boolean).join(" | ")}
            </Text>
          </View>

          <View style={styles.invoiceMeta}>
            <Text style={styles.invoiceTitle}>INVOICE</Text>
            <Text style={styles.metaRow}>
              <Text style={styles.metaLabel}>Invoice No: </Text>
              {data.invoiceNumber}
            </Text>
            <Text style={styles.metaRow}>
              <Text style={styles.metaLabel}>Date: </Text>
              {data.issueDate}
            </Text>
            {data.dueDate ? (
              <Text style={styles.metaRow}>
                <Text style={styles.metaLabel}>Due Date: </Text>
                {data.dueDate}
              </Text>
            ) : null}
          </View>
        </View>

        {/* Two-column Address Block */}
        <View style={styles.addressRow}>
          <View style={styles.addressBox}>
            <Text style={styles.sectionLabel}>Bill To</Text>
            <Text style={styles.customerName}>{data.customerName}</Text>
            <Text style={styles.mutedText}>{data.billingAddress}</Text>
          </View>
          <View style={styles.addressBox}>
            <Text style={styles.sectionLabel}>Delivery Destination</Text>
            <Text style={styles.customerName}>{data.customerName}</Text>
            <Text style={styles.mutedText}>{data.deliveryAddress}</Text>
          </View>
        </View>

        {/* Product Table Header (repeats on every page) */}
        <View style={styles.tableHeader} fixed>
          <Text style={styles.colNo}>#</Text>
          <Text style={styles.colDesc}>Product Description</Text>
          <Text style={styles.colQty}>Qty</Text>
          <Text style={styles.colPrice}>Unit Price</Text>
          <Text style={styles.colAmount}>Amount</Text>
        </View>

        {data.items.map((item, idx) => (
          <View key={idx} style={styles.tableRow} wrap={false}>
            <Text style={styles.colNo}>{idx + 1}</Text>
            <Text style={styles.colDesc}>{item.description}</Text>
            <Text style={styles.colQty}>{item.quantity.toLocaleString("en-LK")}</Text>
            <Text style={styles.colPrice}>{fmt(item.unitPrice)}</Text>
            <Text style={styles.colAmount}>{fmt(item.lineTotal)}</Text>
          </View>
        ))}

        {/* Bottom Payment + Totals */}
        <View style={styles.bottomSection} wrap={false}>
          <View style={styles.paymentBox}>
            <Text style={styles.sectionLabel}>Payment & Bank Details</Text>
            {data.bank ? (
              <>
                <Text style={styles.metaRow}>
                  <Text style={styles.metaLabel}>Bank: </Text>
                  {data.bank.bankName} {data.bank.branchName ? `(${data.bank.branchName})` : ""}
                </Text>
                <Text style={styles.metaRow}>
                  <Text style={styles.metaLabel}>Account Name: </Text>
                  {data.bank.accountName}
                </Text>
                <Text style={styles.metaRow}>
                  <Text style={styles.metaLabel}>Account No: </Text>
                  {data.bank.accountNumber}
                </Text>
              </>
            ) : (
              <Text style={styles.mutedText}>Please update bank details in Settings.</Text>
            )}
          </View>

          <View style={styles.totalsBox}>
            <View style={styles.totalLine}>
              <Text>Total Quantity</Text>
              <Text>{data.totalQuantity.toLocaleString("en-LK")}</Text>
            </View>
            <View style={styles.totalLine}>
              <Text>Subtotal</Text>
              <Text>{fmt(data.subtotal)}</Text>
            </View>
            {Number(data.discountAmount) > 0 ? (
              <View style={styles.totalLine}>
                <Text>Discount</Text>
                <Text>-{fmt(data.discountAmount)}</Text>
              </View>
            ) : null}
            {Number(data.taxAmount) > 0 ? (
              <View style={styles.totalLine}>
                <Text>Tax ({data.taxRate}%)</Text>
                <Text>{fmt(data.taxAmount)}</Text>
              </View>
            ) : null}
            {Number(data.deliveryCharge) > 0 ? (
              <View style={styles.totalLine}>
                <Text>Delivery Charges</Text>
                <Text>{fmt(data.deliveryCharge)}</Text>
              </View>
            ) : null}
            <View style={styles.grandTotalBar}>
              <Text>GRAND TOTAL</Text>
              <Text>{fmt(data.grandTotal)}</Text>
            </View>
          </View>
        </View>

        {data.notes ? (
          <View style={styles.notesBox} wrap={false}>
            <Text style={styles.sectionLabel}>Notes</Text>
            <Text style={styles.mutedText}>{data.notes}</Text>
          </View>
        ) : null}

        {data.showSignature !== false ? (
          <View style={styles.signatureBlock} wrap={false}>
            {data.company.signatureDataUri ? (
              <Image src={data.company.signatureDataUri} style={styles.signatureImg} />
            ) : null}
            <Text style={styles.signatureLine}>Authorized Signature</Text>
          </View>
        ) : null}

        {/* Footer with automatic page numbering */}
        <View style={styles.footer} fixed>
          <Text>Thank you for your business! — {data.company.name}</Text>
          <Text
            render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`}
          />
        </View>
      </Page>
    </Document>
  );
}
