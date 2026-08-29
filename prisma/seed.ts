import {
  PrismaClient,
  Role,
  MerchantStatus,
  MerchantUserRole,
  LeadTimeMode,
  FulfilmentType,
  PaymentStatus,
  FulfilmentStatus,
} from "@prisma/client";

const prisma = new PrismaClient();

function dateOnly(daysFromNow: number) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysFromNow);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

async function main() {
  console.log("Seeding Preordrz demo data...");

  // --- Platform admin -------------------------------------------------
  const admin = await prisma.user.upsert({
    where: { email: "admin@preordrz.com" },
    update: { role: Role.ADMIN },
    create: { email: "admin@preordrz.com", name: "Preordrz Admin", role: Role.ADMIN },
  });

  // --- Demo merchant: a bakery taking pickup + delivery preorders -----
  const owner = await prisma.user.upsert({
    where: { email: "owner@sweetcrumb.example" },
    update: { role: Role.MERCHANT_OWNER },
    create: { email: "owner@sweetcrumb.example", name: "Sam (Sweet Crumb Bakery)", role: Role.MERCHANT_OWNER },
  });

  const merchant = await prisma.merchant.upsert({
    where: { slug: "sweet-crumb-bakery" },
    update: {},
    create: {
      slug: "sweet-crumb-bakery",
      name: "Sweet Crumb Bakery",
      description: "Small-batch sourdough, cakes, and pastries — order ahead, we'll have it ready.",
      location: "Dubai, UAE",
      whatsapp: "971500000000",
      contactPhone: "971500000000",
      contactEmail: "hello@sweetcrumb.example",
      brandColor: "#c2703d",
      status: MerchantStatus.ACTIVE,
      settings: {
        create: {
          pickupEnabled: true,
          deliveryEnabled: true,
          deliveryNotes: "We deliver within 10km of Downtown Dubai. Mention your area in order notes.",
          operatingDays: [1, 2, 3, 4, 5, 6],
          timezone: "Asia/Dubai",
        },
      },
    },
  });

  await prisma.merchantUser.upsert({
    where: { merchantId_userId: { merchantId: merchant.id, userId: owner.id } },
    update: {},
    create: { merchantId: merchant.id, userId: owner.id, role: MerchantUserRole.OWNER },
  });

  // Store-wide default: 24 hour rolling lead time (the platform floor).
  const existingStoreRule = await prisma.leadTimeRule.findFirst({ where: { merchantId: merchant.id, productId: null } });
  if (!existingStoreRule) {
    await prisma.leadTimeRule.create({
      data: { merchantId: merchant.id, mode: LeadTimeMode.ROLLING, minLeadHours: 24 },
    });
  }

  // --- Categories -------------------------------------------------------
  const breadCategory = await prisma.category.upsert({
    where: { merchantId_name: { merchantId: merchant.id, name: "Bread" } },
    update: {},
    create: { merchantId: merchant.id, name: "Bread", sortOrder: 0 },
  });
  const cakeCategory = await prisma.category.upsert({
    where: { merchantId_name: { merchantId: merchant.id, name: "Cakes" } },
    update: {},
    create: { merchantId: merchant.id, name: "Cakes", sortOrder: 1 },
  });

  // --- Products -----------------------------------------------------
  const sourdough = await prisma.product.upsert({
    where: { id: "seed-sourdough" },
    update: {},
    create: {
      id: "seed-sourdough",
      merchantId: merchant.id,
      categoryId: breadCategory.id,
      name: "Classic Sourdough Loaf",
      description: "48-hour fermented, crackly crust.",
      price: 6.5,
      available: true,
      maxPerOrder: 5,
    },
  });

  const birthdayCake = await prisma.product.upsert({
    where: { id: "seed-birthday-cake" },
    update: {},
    create: {
      id: "seed-birthday-cake",
      merchantId: merchant.id,
      categoryId: cakeCategory.id,
      name: "Custom Birthday Cake (6-inch)",
      description: "Needs extra notice — please order at least 3 days ahead.",
      price: 35,
      available: true,
      maxPerOrder: 2,
    },
  });
  // Per-product lead-time override: this cake needs 3 days, longer than the store default.
  await prisma.leadTimeRule.upsert({
    where: { productId: birthdayCake.id },
    update: { mode: LeadTimeMode.ROLLING, minLeadHours: 72 },
    create: { merchantId: merchant.id, productId: birthdayCake.id, mode: LeadTimeMode.ROLLING, minLeadHours: 72 },
  });

  const eidBatch = await prisma.product.upsert({
    where: { id: "seed-eid-batch" },
    update: {},
    create: {
      id: "seed-eid-batch",
      merchantId: merchant.id,
      categoryId: cakeCategory.id,
      name: "Eid Special Batch Box",
      description: "One-off holiday batch — fulfilled on a fixed date only.",
      price: 42,
      available: true,
      stockLimit: 30,
    },
  });
  const eidDate = dateOnly(20);
  await prisma.leadTimeRule.upsert({
    where: { productId: eidBatch.id },
    update: { mode: LeadTimeMode.FIXED_DATES, fixedDates: [eidDate] },
    create: { merchantId: merchant.id, productId: eidBatch.id, mode: LeadTimeMode.FIXED_DATES, fixedDates: [eidDate] },
  });

  // --- Fulfilment dates + slots for the next 10 days (plus the Eid date) --
  const slotTemplate = [
    { startTime: "10:00", endTime: "11:00", maxOrders: 8 },
    { startTime: "14:00", endTime: "15:00", maxOrders: 8 },
    { startTime: "17:00", endTime: "18:00", maxOrders: 5 },
  ];

  for (const offset of [...Array(10).keys()].map((n) => n + 1).concat([20])) {
    const date = dateOnly(offset);
    const fd = await prisma.fulfilmentDate.upsert({
      where: { merchantId_date: { merchantId: merchant.id, date } },
      update: {},
      create: { merchantId: merchant.id, date },
    });
    const existingSlots = await prisma.timeSlot.count({ where: { fulfilmentDateId: fd.id } });
    if (existingSlots === 0) {
      await prisma.timeSlot.createMany({
        data: slotTemplate.map((s) => ({ ...s, fulfilmentDateId: fd.id })),
      });
    }
  }

  // --- A demo customer + one confirmed upcoming order -----------------
  const customerUser = await prisma.user.upsert({
    where: { email: "customer@example.com" },
    update: {},
    create: { email: "customer@example.com", name: "Jamie Customer", role: Role.CUSTOMER },
  });
  const customer = await prisma.customer.upsert({
    where: { userId: customerUser.id },
    update: {},
    create: { userId: customerUser.id, name: "Jamie Customer", email: "customer@example.com" },
  });

  const firstDate = await prisma.fulfilmentDate.findFirst({
    where: { merchantId: merchant.id, date: dateOnly(2) },
    include: { slots: true },
  });

  if (firstDate && firstDate.slots[0]) {
    const existingOrder = await prisma.order.findFirst({ where: { merchantId: merchant.id, customerId: customer.id } });
    if (!existingOrder) {
      await prisma.order.create({
        data: {
          merchantId: merchant.id,
          customerId: customer.id,
          guestToken: "seed-demo-token-0000000000000000",
          customerName: "Jamie Customer",
          customerPhone: "971500000001",
          customerEmail: "customer@example.com",
          fulfilmentType: FulfilmentType.PICKUP,
          fulfilmentDate: firstDate.date,
          timeSlotId: firstDate.slots[0].id,
          referenceTotal: 13,
          paymentStatus: PaymentStatus.UNPAID,
          fulfilmentStatus: FulfilmentStatus.CONFIRMED,
          items: {
            create: [{ productId: sourdough.id, productName: sourdough.name, quantity: 2, unitPrice: 6.5, lineTotal: 13 }],
          },
        },
      });
    }
  }

  console.log("Seed complete.");
  console.log(`  Admin:          ${admin.email}`);
  console.log(`  Merchant owner: ${owner.email}`);
  console.log(`  Storefront:     /store/${merchant.slug}`);
  console.log(`  Customer:       ${customerUser.email}`);
  console.log("  Sign in via the OTP flow for any of the above (dev mode logs the code to the console).");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
