import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const PRELOADED_PRODUCTS = [
  { sku: "TEZ-001", name: "750ml Salad Tray with Clear Lid", unitPrice: "36.08", category: "Food Containers" },
  { sku: "TEZ-002", name: "500ml Burger Box", unitPrice: "16.52", category: "Food Containers" },
  { sku: "TEZ-003", name: "250ml Sleeve Cup with Lid", unitPrice: "23.47", category: "Cups & Lids" },
  { sku: "TEZ-004", name: "350ml Sleeve Cup with Lid", unitPrice: "28.67", category: "Cups & Lids" },
  { sku: "TEZ-005", name: "Cake Bag 1Kg", unitPrice: "288.00", category: "Bakery Packaging" },
  { sku: "TEZ-006", name: "Cake Box 1Kg", unitPrice: "390.00", category: "Bakery Packaging" },
  { sku: "TEZ-007", name: "Cake Box 2Kg", unitPrice: "398.00", category: "Bakery Packaging" },
  { sku: "TEZ-008", name: "Cake Board 11.5 × 11.5", unitPrice: "122.00", category: "Bakery Packaging" },
  { sku: "TEZ-009", name: "900ml Center Lock Lunch Box", unitPrice: "18.63", category: "Food Containers" },
  { sku: "TEZ-010", name: "350ml Orange Coffee Cup and Saucer", unitPrice: "1200.00", category: "Tableware" },
  { sku: "TEZ-011", name: "Non-forming Lunch Box", unitPrice: "26.55", category: "Food Containers" },
];

async function main() {
  // 1. Company & default bank account
  let company = await prisma.company.findFirst();
  if (!company) {
    company = await prisma.company.create({
      data: {
        name: "TEZLAA GLOBAL VENTURES (PVT) LTD",
        country: "Sri Lanka",
        addressLine1: "Colombo, Sri Lanka",
        email: "info@tezlaa.lk",
        phone: "+94 77 000 0000",
        logoUrl: "/brand/tezlaa-logo.svg",
        bankAccounts: {
          create: {
            bankName: "Bank Name (Update in Settings)",
            branchName: "Main Branch",
            accountName: "TEZLAA GLOBAL VENTURES (PVT) LTD",
            accountNumber: "000000000000",
            isDefault: true,
          },
        },
      },
    });
  }

  // 2. Invoice sequence (TEZ/INV/0001)
  await prisma.invoiceSequence.upsert({
    where: { prefix: "TEZ/INV/" },
    update: {},
    create: {
      prefix: "TEZ/INV/",
      nextNumber: 1,
      padding: 4,
    },
  });

  // 3. Categories and 11 preloaded products
  for (const item of PRELOADED_PRODUCTS) {
    const category = await prisma.productCategory.upsert({
      where: { name: item.category },
      update: {},
      create: { name: item.category },
    });

    await prisma.product.upsert({
      where: { sku: item.sku },
      update: {
        name: item.name,
        categoryId: category.id,
      },
      create: {
        sku: item.sku,
        name: item.name,
        unitPrice: item.unitPrice,
        categoryId: category.id,
      },
    });
  }

  // 4. Default settings
  await prisma.setting.upsert({
    where: { key: "invoice_defaults" },
    update: {},
    create: {
      key: "invoice_defaults",
      value: {
        currency: "LKR",
        currencySymbol: "Rs.",
        defaultTaxRate: 0,
        thankYouMessage: "Thank you for your business!",
      },
    },
  });

  console.log(`Seeded TEZLAA company (${company.id}) and ${PRELOADED_PRODUCTS.length} products.`);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
