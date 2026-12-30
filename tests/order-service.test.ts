import { readFileSync } from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseDateOnly } from "@/domain/dates";
import type { OrderStage, ServiceType } from "@/domain/types";

// Mocked Prisma tests: verify service logic, error mapping, and route contracts
// deterministically without touching the Neon database. Real PostgreSQL rollback
// behavior must be verified against an isolated integration database.
const mockPrisma = vi.hoisted(() => {
  const tx = {
    order: {
      updateMany: vi.fn(),
      findUniqueOrThrow: vi.fn(),
    },
    orderHistory: {
      create: vi.fn(),
    },
  };

  return {
    order: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      findFirst: vi.fn(),
    },
    $transaction: vi.fn(async (callback: (client: typeof tx) => Promise<unknown>) =>
      callback(tx)
    ),
    tx,
  };
});

vi.mock("@/lib/prisma", () => ({
  prisma: mockPrisma,
}));

import { GET as getOrdersRoute } from "@/app/api/orders/route";
import { GET as getOrderDetailRoute } from "@/app/api/orders/[reference]/route";
import { POST as postTransitionRoute } from "@/app/api/orders/[reference]/transition/route";

interface SampleFixtureRow {
  reference: string;
  customerName: string;
  email: string;
  service: ServiceType;
  receivedOn: string;
  stage: OrderStage;
  stageSince: string;
  neededBy: string | null;
  heldFrom: OrderStage | null;
  holdReason: string | null;
}

const SAMPLE_FIXTURE: readonly SampleFixtureRow[] = JSON.parse(
  readFileSync(path.resolve(process.cwd(), "data/orders.json"), "utf8")
) as SampleFixtureRow[];

function toDbOrderRow(row: SampleFixtureRow, index: number, version = 0) {
  return {
    id: `ord_${index + 1}`,
    reference: row.reference,
    customerName: row.customerName,
    service: row.service,
    receivedOn: parseDateOnly(row.receivedOn),
    stage: row.stage,
    stageSince: parseDateOnly(row.stageSince),
    neededBy: row.neededBy ? parseDateOnly(row.neededBy) : null,
    heldFrom: row.heldFrom,
    holdReason: row.holdReason,
    version,
  };
}

function makeTransitionRequest(body: unknown): Request {
  return new Request("http://localhost/api/orders/PT-1001/transition", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("operations API routes (mocked Prisma)", () => {
  const dbRows = SAMPLE_FIXTURE.map((row, idx) => toDbOrderRow(row, idx, 0));

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("REFERENCE_DATE", "2027-01-11");
    mockPrisma.$transaction.mockImplementation(
      async (callback: (client: typeof mockPrisma.tx) => Promise<unknown>) =>
        callback(mockPrisma.tx)
    );
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("GET /api/orders returns unfiltered list with overall counts and no-store header", async () => {
    mockPrisma.order.findMany.mockResolvedValue(dbRows);

    const response = await getOrdersRoute(new NextRequest("http://localhost/api/orders"));
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");

    const data = await response.json();
    expect(data.referenceDate).toBe("2027-01-11");
    expect(data.filteredCount).toBe(12);
    expect(data.orders).toHaveLength(12);
    expect(data.overallCounts).toEqual({
      total: 12,
      open: 11,
      late: 4,
      atRisk: 4,
      onTrack: 3,
      delivered: 1,
      onHold: 2,
    });
    // First order sorted by risk (LATE), then dueDate (2027-01-06 PT-1009)
    expect(data.orders[0].reference).toBe("PT-1009");
    expect(data.orders[0].holdReasonMissing).toBe(true);
    expect(data.orders[0].holdReason).toBeNull();
  });

  it("GET /api/orders filters by stage, risk, and AND combination while preserving overallCounts", async () => {
    mockPrisma.order.findMany.mockResolvedValue(dbRows);

    const stageRes = await getOrdersRoute(
      new NextRequest("http://localhost/api/orders?stage=ON_HOLD")
    );
    const stageData = await stageRes.json();
    expect(stageData.filteredCount).toBe(2);
    expect(stageData.orders.map((o: { reference: string }) => o.reference)).toEqual([
      "PT-1009",
      "PT-1004",
    ]);
    expect(stageData.overallCounts.total).toBe(12);

    const riskRes = await getOrdersRoute(
      new NextRequest("http://localhost/api/orders?risk=LATE")
    );
    const riskData = await riskRes.json();
    expect(riskData.filteredCount).toBe(4);
    expect(riskData.overallCounts.late).toBe(4);

       const comboRes = await getOrdersRoute(
      new NextRequest("http://localhost/api/orders?stage=ON_HOLD&risk=LATE")
    );

    const comboData = await comboRes.json();

    expect(comboData.filteredCount).toBe(1);
    expect(comboData.orders[0].reference).toBe("PT-1009");
    expect(comboData.overallCounts.total).toBe(12);

    const unfilteredRes = await getOrdersRoute(
      new NextRequest("http://localhost/api/orders")
    );

    const unfilteredData = await unfilteredRes.json();

    // The work queue must remain independent of dashboard filters.
    expect(stageData.workQueue).toEqual(unfilteredData.workQueue);
    expect(riskData.workQueue).toEqual(unfilteredData.workQueue);
    expect(comboData.workQueue).toEqual(unfilteredData.workQueue);

    expect(
      comboData.workQueue.recommended.map(
        (o: { reference: string }) => o.reference
      )
    ).toEqual([
      "PT-1001",
      "PT-1012",
      "PT-1010",
      "PT-1002",
      "PT-1003",
      "PT-1007",
      "PT-1008",
      "PT-1011",
      "PT-1006",
    ]);

    expect(
      comboData.workQueue.blocked.map(
        (o: { reference: string }) => o.reference
      )
    ).toEqual([
      "PT-1009",
      "PT-1004",
    ]);
  });

  it("GET /api/orders rejects invalid filter values with 400", async () => {
    const res = await getOrdersRoute(
      new NextRequest("http://localhost/api/orders?stage=BOGUS&risk=SUPER_LATE")
    );
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error.code).toBe("INVALID_QUERY");
    expect(mockPrisma.order.findMany).not.toHaveBeenCalled();
  });

  it("GET /api/orders/[reference] returns deterministic history ordering and flags missing hold reason", async () => {
    const pt1009 = dbRows.find((r) => r.reference === "PT-1009");
    if (!pt1009) throw new Error("Missing PT-1009 fixture");

    mockPrisma.order.findUnique.mockResolvedValue({
      ...pt1009,
      history: [
        {
          id: "h_2",
          action: "HOLD",
          fromStage: "DOCS_CHECKED",
          toStage: "ON_HOLD",
          actorName: "Sam",
          reason: "Re-scan",
          createdAt: new Date("2027-01-11T10:00:00.000Z"),
        },
        {
          id: "h_1",
          action: "ADVANCE",
          fromStage: "RECEIVED",
          toStage: "DOCS_CHECKED",
          actorName: "Maya",
          reason: null,
          createdAt: new Date("2027-01-11T09:00:00.000Z"),
        },
      ],
    });

    const res = await getOrderDetailRoute(new Request("http://localhost/api/orders/pt-1009"), {
      params: Promise.resolve({ reference: "  pt-1009 " }),
    });
    expect(res.status).toBe(200);
    expect(mockPrisma.order.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { reference: "PT-1009" },
        select: expect.objectContaining({
          history: expect.objectContaining({
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          }),
        }),
      })
    );

    const data = await res.json();
    expect(data.holdReasonMissing).toBe(true);
    expect(data.history.map((h: { id: string }) => h.id)).toEqual(["h_2", "h_1"]);
  });

  it("GET /api/orders/[reference] returns 404 for unknown orders", async () => {
    mockPrisma.order.findUnique.mockResolvedValue(null);

    const res = await getOrderDetailRoute(new Request("http://localhost/api/orders/PT-9999"), {
      params: Promise.resolve({ reference: "PT-9999" }),
    });
    expect(res.status).toBe(404);
    const data = await res.json();
    expect(data.error.code).toBe("ORDER_NOT_FOUND");
  });

  it("POST transition advances order atomically and writes exactly one history entry", async () => {
    const pt1001 = dbRows.find((r) => r.reference === "PT-1001");
    if (!pt1001) throw new Error("Missing PT-1001 fixture");

    mockPrisma.order.findUnique.mockResolvedValue(pt1001);
    mockPrisma.tx.order.updateMany.mockResolvedValue({ count: 1 });
    mockPrisma.tx.orderHistory.create.mockResolvedValue({ id: "h_new" });
    mockPrisma.tx.order.findUniqueOrThrow.mockResolvedValue({
      ...pt1001,
      stage: "ISSUED",
      stageSince: parseDateOnly("2027-01-11"),
      version: 1,
    });

    const res = await postTransitionRoute(
      makeTransitionRequest({
        action: "ADVANCE",
        expectedVersion: 0,
        actorName: "  Ops Lead  ",
      }),
      { params: Promise.resolve({ reference: "PT-1001" }) }
    );

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.stage).toBe("ISSUED");
    expect(data.stageSince).toBe("2027-01-11");
    expect(data.version).toBe(1);

    expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
    expect(mockPrisma.tx.order.updateMany).toHaveBeenCalledWith({
      where: { id: pt1001.id, version: 0 },
      data: {
        stage: "ISSUED",
        stageSince: parseDateOnly("2027-01-11"),
        heldFrom: null,
        holdReason: null,
        version: { increment: 1 },
      },
    });
    expect(mockPrisma.tx.orderHistory.create).toHaveBeenCalledTimes(1);
    expect(mockPrisma.tx.orderHistory.create).toHaveBeenCalledWith({
      data: {
        orderId: pt1001.id,
        action: "ADVANCE",
        fromStage: "SUBMITTED",
        toStage: "ISSUED",
        actorName: "Ops Lead",
        reason: null,
      },
    });
  });

  it("POST transition handles valid HOLD and RELEASE_HOLD", async () => {
    const pt1002 = dbRows.find((r) => r.reference === "PT-1002");
    const pt1009 = dbRows.find((r) => r.reference === "PT-1009");
    if (!pt1002 || !pt1009) throw new Error("Missing fixtures");

    mockPrisma.order.findUnique.mockResolvedValue(pt1002);
    mockPrisma.tx.order.updateMany.mockResolvedValue({ count: 1 });
    mockPrisma.tx.orderHistory.create.mockResolvedValue({ id: "h_hold" });
    mockPrisma.tx.order.findUniqueOrThrow.mockResolvedValue({
      ...pt1002,
      stage: "ON_HOLD",
      stageSince: parseDateOnly("2027-01-11"),
      heldFrom: "DOCS_CHECKED",
      holdReason: "Signature blurred",
      version: 1,
    });

    const holdRes = await postTransitionRoute(
      makeTransitionRequest({
        action: "HOLD",
        expectedVersion: 0,
        actorName: "Raj",
        reason: "  Signature blurred  ",
      }),
      { params: Promise.resolve({ reference: "PT-1002" }) }
    );
    expect(holdRes.status).toBe(200);
    expect(mockPrisma.tx.orderHistory.create).toHaveBeenCalledWith({
      data: {
        orderId: pt1002.id,
        action: "HOLD",
        fromStage: "DOCS_CHECKED",
        toStage: "ON_HOLD",
        actorName: "Raj",
        reason: "Signature blurred",
      },
    });

    vi.clearAllMocks();
    mockPrisma.order.findUnique.mockResolvedValue(pt1009);
    mockPrisma.tx.order.updateMany.mockResolvedValue({ count: 1 });
    mockPrisma.tx.orderHistory.create.mockResolvedValue({ id: "h_rel" });
    mockPrisma.tx.order.findUniqueOrThrow.mockResolvedValue({
      ...pt1009,
      stage: "DOCS_CHECKED",
      stageSince: parseDateOnly("2027-01-11"),
      heldFrom: null,
      holdReason: null,
      version: 1,
    });

    const releaseRes = await postTransitionRoute(
      makeTransitionRequest({
        action: "RELEASE_HOLD",
        expectedVersion: 0,
        actorName: "Raj",
      }),
      { params: Promise.resolve({ reference: "PT-1009" }) }
    );
    expect(releaseRes.status).toBe(200);
    expect(mockPrisma.tx.orderHistory.create).toHaveBeenCalledWith({
      data: {
        orderId: pt1009.id,
        action: "RELEASE_HOLD",
        fromStage: "ON_HOLD",
        toStage: "DOCS_CHECKED",
        actorName: "Raj",
        reason: null,
      },
    });
    const releaseData = await releaseRes.json();
    expect(releaseData.stage).toBe("DOCS_CHECKED");
    expect(releaseData.heldFrom).toBeNull();
    expect(releaseData.holdReason).toBeNull();
    expect(releaseData.holdReasonMissing).toBe(false);
  });

  it("POST transition preserves previous trimmed hold reason in RELEASE_HOLD history while clearing active hold", async () => {
    const pt1004 = dbRows.find((r) => r.reference === "PT-1004");
    if (!pt1004) throw new Error("Missing PT-1004 fixture");

    mockPrisma.order.findUnique.mockResolvedValue({
      ...pt1004,
      holdReason: "  Passport scan unreadable  ",
    });
    mockPrisma.tx.order.updateMany.mockResolvedValue({ count: 1 });
    mockPrisma.tx.orderHistory.create.mockResolvedValue({ id: "h_rel_reason" });
    mockPrisma.tx.order.findUniqueOrThrow.mockResolvedValue({
      ...pt1004,
      stage: "RECEIVED",
      stageSince: parseDateOnly("2027-01-11"),
      heldFrom: null,
      holdReason: null,
      version: 1,
    });

    const res = await postTransitionRoute(
      makeTransitionRequest({
        action: "RELEASE_HOLD",
        expectedVersion: 0,
        actorName: "José García",
      }),
      { params: Promise.resolve({ reference: "PT-1004" }) }
    );

    expect(res.status).toBe(200);
    expect(mockPrisma.tx.order.updateMany).toHaveBeenCalledWith({
      where: { id: pt1004.id, version: 0 },
      data: {
        stage: "RECEIVED",
        stageSince: parseDateOnly("2027-01-11"),
        heldFrom: null,
        holdReason: null,
        version: { increment: 1 },
      },
    });
    expect(mockPrisma.tx.orderHistory.create).toHaveBeenCalledWith({
      data: {
        orderId: pt1004.id,
        action: "RELEASE_HOLD",
        fromStage: "ON_HOLD",
        toStage: "RECEIVED",
        actorName: "José García",
        reason: "Passport scan unreadable",
      },
    });

    const data = await res.json();
    expect(data.holdReason).toBeNull();
    expect(data.heldFrom).toBeNull();
    expect(data.stage).toBe("RECEIVED");
  });

  it("POST transition rejects control/format characters in actorName and NUL in reason with 400", async () => {
    const badActors = [
      "Asha\u0000Menon",
      "Asha\nMenon",
      "Asha\u200BMenon",
      "Asha\u202EMenon",
    ];

    for (const actorName of badActors) {
      const res = await postTransitionRoute(
        makeTransitionRequest({
          action: "ADVANCE",
          expectedVersion: 0,
          actorName,
        }),
        { params: Promise.resolve({ reference: "PT-1001" }) }
      );
      expect(res.status).toBe(400);
      expect((await res.json()).error.code).toBe("INVALID_INPUT");
    }

    const nulReasonRes = await postTransitionRoute(
      makeTransitionRequest({
        action: "HOLD",
        expectedVersion: 0,
        actorName: "Ops Lead",
        reason: "Bad\u0000note",
      }),
      { params: Promise.resolve({ reference: "PT-1001" }) }
    );
    expect(nulReasonRes.status).toBe(400);
    expect((await nulReasonRes.json()).error.code).toBe("INVALID_INPUT");
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  it("POST transition returns 400 for malformed JSON, missing expectedVersion, and unexpected fields", async () => {
    const badJson = await postTransitionRoute(makeTransitionRequest("{invalid"), {
      params: Promise.resolve({ reference: "PT-1001" }),
    });
    expect(badJson.status).toBe(400);
    expect((await badJson.json()).error.code).toBe("INVALID_JSON");

    const missingVersion = await postTransitionRoute(
      makeTransitionRequest({ action: "ADVANCE", actorName: "Ops" }),
      { params: Promise.resolve({ reference: "PT-1001" }) }
    );
    expect(missingVersion.status).toBe(400);
    expect((await missingVersion.json()).error.code).toBe("INVALID_INPUT");

    const extraField = await postTransitionRoute(
      makeTransitionRequest({
        action: "ADVANCE",
        expectedVersion: 0,
        actorName: "Ops",
        customerName: "Tampered",
      }),
      { params: Promise.resolve({ reference: "PT-1001" }) }
    );
    expect(extraField.status).toBe(400);
    expect((await extraField.json()).error.code).toBe("INVALID_INPUT");
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  it("POST transition rejects business-rule violations with 422 and no audit event", async () => {
    const pt1001 = dbRows.find((r) => r.reference === "PT-1001");
    const pt1005 = dbRows.find((r) => r.reference === "PT-1005");
    if (!pt1001 || !pt1005) throw new Error("Missing fixtures");

    const cases: Array<{ row: typeof pt1001; body: Record<string, unknown>; code: string }> = [
      {
        row: pt1001,
        body: { action: "ADVANCE", expectedVersion: 0, actorName: "Ops", targetStage: "DELIVERED" },
        code: "INVALID_TARGET_STAGE",
      },
      {
        row: pt1001,
        body: { action: "ADVANCE", expectedVersion: 0, actorName: "Ops", targetStage: "DOCS_CHECKED" },
        code: "INVALID_TARGET_STAGE",
      },
      {
        row: pt1001,
        body: { action: "HOLD", expectedVersion: 0, actorName: "Ops", reason: "   " },
        code: "INVALID_REASON",
      },
      {
        row: pt1001,
        body: { action: "HOLD", expectedVersion: 0, actorName: "Ops" },
        code: "INVALID_REASON",
      },
      {
        row: pt1001,
        body: { action: "ADVANCE", expectedVersion: 0, actorName: "   " },
        code: "INVALID_ACTOR",
      },
      {
        row: pt1005,
        body: { action: "ADVANCE", expectedVersion: 0, actorName: "Ops" },
        code: "ORDER_DELIVERED",
      },
    ];

    for (const testCase of cases) {
      vi.clearAllMocks();
      mockPrisma.order.findUnique.mockResolvedValue(testCase.row);

      const res = await postTransitionRoute(makeTransitionRequest(testCase.body), {
        params: Promise.resolve({ reference: testCase.row.reference }),
      });
      expect(res.status).toBe(422);
      expect((await res.json()).error.code).toBe(testCase.code);
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
      expect(mockPrisma.tx.orderHistory.create).not.toHaveBeenCalled();
    }
  });

  it("POST transition returns 404 for unknown order", async () => {
    mockPrisma.order.findUnique.mockResolvedValue(null);

    const res = await postTransitionRoute(
      makeTransitionRequest({ action: "ADVANCE", expectedVersion: 0, actorName: "Ops" }),
      { params: Promise.resolve({ reference: "PT-9999" }) }
    );
    expect(res.status).toBe(404);
    expect((await res.json()).error.code).toBe("ORDER_NOT_FOUND");
  });

  it("POST transition returns 409 on stale expectedVersion or concurrent updateMany conflict", async () => {
    const pt1001 = dbRows.find((r) => r.reference === "PT-1001");
    if (!pt1001) throw new Error("Missing PT-1001 fixture");

    // Pre-transaction version mismatch
    mockPrisma.order.findUnique.mockResolvedValue({ ...pt1001, version: 2 });
    const staleRes = await postTransitionRoute(
      makeTransitionRequest({ action: "ADVANCE", expectedVersion: 1, actorName: "Ops" }),
      { params: Promise.resolve({ reference: "PT-1001" }) }
    );
    expect(staleRes.status).toBe(409);
    expect((await staleRes.json()).error.code).toBe("VERSION_CONFLICT");
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();

    // Concurrent race where updateMany matches 0 rows inside transaction
    vi.clearAllMocks();
    mockPrisma.order.findUnique.mockResolvedValue({ ...pt1001, version: 1 });
    mockPrisma.tx.order.updateMany.mockResolvedValue({ count: 0 });
    const raceRes = await postTransitionRoute(
      makeTransitionRequest({ action: "ADVANCE", expectedVersion: 1, actorName: "Ops" }),
      { params: Promise.resolve({ reference: "PT-1001" }) }
    );
    expect(raceRes.status).toBe(409);
    expect((await raceRes.json()).error.code).toBe("VERSION_CONFLICT");
    expect(mockPrisma.tx.orderHistory.create).not.toHaveBeenCalled();
  });

  it("POST transition returns generic 500 when history insertion fails inside mocked transaction", async () => {
    const pt1001 = dbRows.find((r) => r.reference === "PT-1001");
    if (!pt1001) throw new Error("Missing PT-1001 fixture");

    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      mockPrisma.order.findUnique.mockResolvedValue(pt1001);
      mockPrisma.tx.order.updateMany.mockResolvedValue({ count: 1 });
      mockPrisma.tx.orderHistory.create.mockRejectedValue(
        new Error("Sensitive Prisma constraint error details")
      );

      const res = await postTransitionRoute(
        makeTransitionRequest({ action: "ADVANCE", expectedVersion: 0, actorName: "Ops" }),
        { params: Promise.resolve({ reference: "PT-1001" }) }
      );
      expect(res.status).toBe(500);
      const data = await res.json();
      expect(data.error).toEqual({
        code: "INTERNAL_ERROR",
        message: "An unexpected server error occurred.",
      });
      expect(JSON.stringify(data)).not.toContain("Sensitive Prisma");
    } finally {
      consoleErrorSpy.mockRestore();
    }
  });
});
