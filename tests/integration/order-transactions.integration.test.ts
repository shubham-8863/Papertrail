import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { parseDateOnly } from "@/domain/dates";
import { ServiceError } from "@/lib/api-response";
import { resolveIsolatedTestDatabaseUrl } from "./db-isolation";

const REFERENCE_DATE = "2027-01-11";

interface InjectedFailureState {
  enabled: boolean;
  targetReference: string | null;
  inTransactionSnapshot: { stage: string; version: number } | null;
}

const failureState = vi.hoisted<InjectedFailureState>(() => ({
  enabled: false,
  targetReference: null,
  inTransactionSnapshot: null,
}));

const testDbHolder = vi.hoisted<{ client: PrismaClient | null }>(() => ({
  client: null,
}));

function getTestPrisma(): PrismaClient {
  if (!testDbHolder.client) {
    throw new Error("Isolated test PrismaClient has not been initialized.");
  }
  return testDbHolder.client;
}

// Route @/lib/prisma imports inside order.service.ts strictly to the isolated
// TEST_DATABASE_URL PrismaClient. During the rollback test only, the wrapper
// throws on orderHistory.create after capturing the uncommitted Order state
// inside the same open PostgreSQL transaction.
vi.mock("@/lib/prisma", () => ({
  prisma: new Proxy(
    {},
    {
      get(_target, prop) {
        const client = getTestPrisma();

        if (prop === "$transaction") {
          return async <T>(
            callback: (tx: unknown) => Promise<T>,
            options?: { maxWait?: number; timeout?: number }
          ): Promise<T> => {
            return client.$transaction(async (tx) => {
              const wrappedTx = new Proxy(tx, {
                get(txTarget, txProp, txReceiver) {
                  if (txProp === "orderHistory" && failureState.enabled) {
                    return new Proxy(txTarget.orderHistory, {
                      get(histTarget, histProp, histReceiver) {
                        if (histProp === "create") {
                          return async () => {
                            failureState.enabled = false;
                            if (failureState.targetReference) {
                              failureState.inTransactionSnapshot =
                                await txTarget.order.findUnique({
                                  where: { reference: failureState.targetReference },
                                  select: { stage: true, version: true },
                                });
                            }
                            throw new Error(
                              "Injected history insert failure for rollback test."
                            );
                          };
                        }
                        return Reflect.get(histTarget, histProp, histReceiver);
                      },
                    });
                  }
                  return Reflect.get(txTarget, txProp, txReceiver);
                },
              });

              return callback(wrappedTx);
            }, options);
          };
        }

        const value = Reflect.get(client, prop, client);
        return typeof value === "function" ? value.bind(client) : value;
      },
    }
  ),
}));

import { transitionOrder } from "@/services/order.service";

const runTag = `${Date.now()}-${randomUUID().slice(0, 6).toUpperCase()}`;
const createdOrderIds: string[] = [];

async function createTestOrder(reference: string) {
  const created = await getTestPrisma().order.create({
    data: {
      reference,
      customerName: "Integration Test Customer",
      email: "integration.test@example.com",
      service: "POLICE_CERT",
      receivedOn: parseDateOnly("2027-01-08"),
      stage: "RECEIVED",
      stageSince: parseDateOnly("2027-01-08"),
      neededBy: null,
      heldFrom: null,
      holdReason: null,
      version: 0,
    },
    select: {
      id: true,
      reference: true,
      stage: true,
      version: true,
    },
  });

  createdOrderIds.push(created.id);
  return created;
}

describe("PostgreSQL integration tests (isolated TEST_DATABASE_URL)", () => {
  beforeAll(async () => {
    const isolatedUrl = resolveIsolatedTestDatabaseUrl();
    testDbHolder.client = new PrismaClient({
      datasources: {
        db: { url: isolatedUrl },
      },
    });
    await testDbHolder.client.$connect();
  });

  afterAll(async () => {
    failureState.enabled = false;
    failureState.targetReference = null;
    failureState.inTransactionSnapshot = null;

    const client = testDbHolder.client;
    if (!client) {
      return;
    }

    try {
      if (createdOrderIds.length > 0) {
        // Delete child history rows first because OrderHistory uses onDelete: Restrict.
        await client.orderHistory.deleteMany({
          where: { orderId: { in: createdOrderIds } },
        });
        await client.order.deleteMany({
          where: { id: { in: createdOrderIds } },
        });

        const remainingOrders = await client.order.count({
          where: { id: { in: createdOrderIds } },
        });
        const remainingHistory = await client.orderHistory.count({
          where: { orderId: { in: createdOrderIds } },
        });
        expect(remainingOrders).toBe(0);
        expect(remainingHistory).toBe(0);
      }
    } finally {
      await client.$disconnect();
      testDbHolder.client = null;
    }
  });

  it("allows exactly one of two concurrent transitions using the same expectedVersion", async () => {
    const reference = `IT-${runTag}-CONC`;
    const created = await createTestOrder(reference);

    const results = await Promise.allSettled([
      transitionOrder(
        reference,
        { action: "ADVANCE", expectedVersion: 0, actorName: "Operator One" },
        REFERENCE_DATE
      ),
      transitionOrder(
        reference,
        { action: "ADVANCE", expectedVersion: 0, actorName: "Operator Two" },
        REFERENCE_DATE
      ),
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);

    const conflict = rejected[0]?.reason;
    expect(conflict).toBeInstanceOf(ServiceError);
    if (conflict instanceof ServiceError) {
      expect(conflict.status).toBe(409);
      expect(conflict.code).toBe("VERSION_CONFLICT");
    }

    const persisted = await getTestPrisma().order.findUniqueOrThrow({
      where: { id: created.id },
      select: {
        stage: true,
        stageSince: true,
        version: true,
        history: {
          select: {
            action: true,
            fromStage: true,
            toStage: true,
            actorName: true,
            reason: true,
          },
        },
      },
    });

    expect(persisted.stage).toBe("DOCS_CHECKED");
    expect(persisted.stageSince.toISOString().slice(0, 10)).toBe(REFERENCE_DATE);
    expect(persisted.version).toBe(1);
    expect(persisted.history).toHaveLength(1);
    expect(persisted.history[0]).toMatchObject({
      action: "ADVANCE",
      fromStage: "RECEIVED",
      toStage: "DOCS_CHECKED",
      reason: null,
    });
  });

  it("rolls back the PostgreSQL order update when history insertion fails inside $transaction", async () => {
    const reference = `IT-${runTag}-ROLL`;
    const created = await createTestOrder(reference);

    failureState.targetReference = reference;
    failureState.inTransactionSnapshot = null;
    failureState.enabled = true;

    await expect(
      transitionOrder(
        reference,
        { action: "ADVANCE", expectedVersion: 0, actorName: "Rollback Operator" },
        REFERENCE_DATE
      )
    ).rejects.toThrow("Injected history insert failure for rollback test.");

    // Confirm the Order UPDATE actually ran inside the open transaction before failure.
    expect(failureState.inTransactionSnapshot).toEqual({
      stage: "DOCS_CHECKED",
      version: 1,
    });

    // Confirm PostgreSQL rolled back the entire transaction cleanly.
    const persisted = await getTestPrisma().order.findUniqueOrThrow({
      where: { id: created.id },
      select: {
        stage: true,
        stageSince: true,
        version: true,
        history: { select: { id: true } },
      },
    });

    expect(persisted.stage).toBe("RECEIVED");
    expect(persisted.stageSince.toISOString().slice(0, 10)).toBe("2027-01-08");
    expect(persisted.version).toBe(0);
    expect(persisted.history).toHaveLength(0);
  });
});
