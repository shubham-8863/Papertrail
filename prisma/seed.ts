import { readFile } from "node:fs/promises";
import path from "node:path";
import { OrderStage, PrismaClient, ServiceType } from "@prisma/client";
import { z } from "zod";

const ISO_DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function parseDateOnlyToUtc(value: string): Date {
  if (!ISO_DATE_ONLY_PATTERN.test(value)) {
    throw new Error(`Invalid date-only value "${value}". Expected YYYY-MM-DD.`);
  }

  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new Error(`Invalid calendar date "${value}".`);
  }

  return date;
}

const seedOrderSchema = z.object({
  reference: z.string().trim().min(1),
  customerName: z.string().trim().min(1),
  email: z.string(),
  service: z.nativeEnum(ServiceType),
  receivedOn: z.string().regex(ISO_DATE_ONLY_PATTERN),
  stage: z.nativeEnum(OrderStage),
  stageSince: z.string().regex(ISO_DATE_ONLY_PATTERN),
  neededBy: z.string().regex(ISO_DATE_ONLY_PATTERN).nullable(),
  heldFrom: z.nativeEnum(OrderStage).nullable(),
  holdReason: z.string().nullable(),
});

const seedFileSchema = z.array(seedOrderSchema);

const prisma = new PrismaClient();

async function main(): Promise<void> {
  if (!process.env.DATABASE_URL) {
    throw new Error(
      "DATABASE_URL is not set. Create a local .env file from .env.example before seeding."
    );
  }

  const dataPath = path.resolve(process.cwd(), "data", "orders.json");
  const rawContents = await readFile(dataPath, "utf8");
  const parsedOrders = seedFileSchema.parse(JSON.parse(rawContents));

  const seenReferences = new Set<string>();
  for (const order of parsedOrders) {
    if (seenReferences.has(order.reference)) {
      throw new Error(`Duplicate order reference in seed file: ${order.reference}`);
    }
    seenReferences.add(order.reference);

    if (order.stage === OrderStage.ON_HOLD) {
      if (!order.heldFrom || order.heldFrom === OrderStage.DELIVERED || order.heldFrom === OrderStage.ON_HOLD) {
        throw new Error(`Invalid heldFrom for on-hold order ${order.reference}.`);
      }
    } else if (order.heldFrom !== null) {
      throw new Error(`Non-held order ${order.reference} must not have heldFrom set.`);
    }
  }

  const records = parsedOrders.map((order) => ({
    reference: order.reference,
    customerName: order.customerName,
    email: order.email.trim().toLowerCase(),
    service: order.service,
    receivedOn: parseDateOnlyToUtc(order.receivedOn),
    stage: order.stage,
    stageSince: parseDateOnlyToUtc(order.stageSince),
    neededBy: order.neededBy ? parseDateOnlyToUtc(order.neededBy) : null,
    heldFrom: order.heldFrom,
    // Preserve legacy null holdReason (e.g., PT-1009) verbatim.
    holdReason: order.holdReason,
  }));

  // Non-destructive and idempotent: inserts missing sample orders only and
  // leaves any existing orders and order history untouched.
  const result = await prisma.order.createMany({
    data: records,
    skipDuplicates: true,
  });

  const skippedCount = records.length - result.count;
  console.log(
    `Seed complete: ${result.count} inserted, ${skippedCount} already existed (source records: ${records.length}).`
  );
}

main()
  .catch((error: unknown) => {
    console.error("Failed to seed database:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
