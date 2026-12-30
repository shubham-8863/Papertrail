import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseDateOnly } from "@/domain/dates";

// Mocked Prisma tests for customer tracking allowlist and privacy guarantees.
const mockPrisma = vi.hoisted(() => ({
  order: {
    findFirst: vi.fn(),
  },
}));

vi.mock("@/lib/prisma", () => ({
  prisma: mockPrisma,
}));

import { POST as postTrackRoute } from "@/app/api/track/route";

function makeTrackRequest(body: unknown): Request {
  return new Request("http://localhost/api/track", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("POST /api/track (mocked Prisma)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("REFERENCE_DATE", "2027-01-11");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns customer-safe allowlist for normalized mixed-case reference and email", async () => {
    mockPrisma.order.findFirst.mockResolvedValue({
      reference: "PT-1003",
      service: "FINGERPRINT",
      stage: "RECEIVED",
      receivedOn: parseDateOnly("2027-01-07"),
      heldFrom: null,
    });

    const res = await postTrackRoute(
      makeTrackRequest({
        reference: "  pt-1003  ",
        email: "  Mei.Tanaka@Example.com  ",
      })
    );

    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(mockPrisma.order.findFirst).toHaveBeenCalledWith({
      where: {
        reference: "PT-1003",
        email: "mei.tanaka@example.com",
      },
      select: {
        reference: true,
        service: true,
        stage: true,
        receivedOn: true,
        heldFrom: true,
      },
    });

    const data = await res.json();
    expect(Object.keys(data).sort()).toEqual(
      [
        "estimatedTargetDate",
        "progress",
        "reference",
        "serviceLabel",
        "statusDescription",
        "statusLabel",
        "targetDateNote",
      ].sort()
    );
    expect(data.reference).toBe("PT-1003");
    expect(data.serviceLabel).toBe("Fingerprinting");
    expect(data.estimatedTargetDate).toBe("2027-01-12");
    expect(data.targetDateNote).toMatch(/estimate/i);
    expect(data.progress.currentStep).toBe(1);
    expect(data.progress.totalSteps).toBe(5);
    expect(data.progress.isOnHold).toBe(false);
  });

  it("uses customer-friendly ON_HOLD copy and never leaks internal hold reasons or audit history", async () => {
    mockPrisma.order.findFirst.mockResolvedValue({
      reference: "PT-1004",
      service: "POLICE_CERT",
      stage: "ON_HOLD",
      receivedOn: parseDateOnly("2027-01-04"),
      heldFrom: "RECEIVED",
      // Extra fields simulate accidental over-fetching — allowlist must still drop them.
      holdReason: "Passport scan unreadable",
      email: "lucas.pereira@example.com",
      id: "internal_cuid_123",
      version: 4,
      history: [{ actorName: "Secret Operator", reason: "Internal note" }],
    });

    const res = await postTrackRoute(
      makeTrackRequest({
        reference: "PT-1004",
        email: "lucas.pereira@example.com",
      })
    );

    expect(res.status).toBe(200);
    const data = await res.json();
    const rawJson = JSON.stringify(data);

    expect(data.statusLabel).toBe("On hold");
    expect(data.statusLabel).not.toMatch(/action needed/i);
    expect(data.statusDescription).not.toMatch(/must|paused|clock|stop/i);
    expect(data.progress.isOnHold).toBe(true);
    expect(rawJson).not.toContain("Passport scan unreadable");
    expect(rawJson).not.toContain("lucas.pereira@example.com");
    expect(rawJson).not.toContain("internal_cuid_123");
    expect(rawJson).not.toContain("Secret Operator");
    expect(rawJson).not.toContain("Internal note");
    expect(rawJson).not.toContain("history");
    expect(rawJson).not.toContain("version");
    expect(rawJson).not.toContain("holdReason");
  });

  it("preserves same-day target date when due date equals reference date", async () => {
    mockPrisma.order.findFirst.mockResolvedValue({
      reference: "PT-1002",
      service: "APOSTILLE",
      stage: "DOCS_CHECKED",
      receivedOn: parseDateOnly("2026-12-31"),
      heldFrom: null,
    });

    const res = await postTrackRoute(
      makeTrackRequest({
        reference: "PT-1002",
        email: "daniel.okoro@example.com",
      })
    );

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.estimatedTargetDate).toBe("2027-01-11");
    expect(data.targetDateNote).toMatch(/estimate/i);
  });

  it("returns null estimatedTargetDate with explanation for overdue open orders", async () => {
    mockPrisma.order.findFirst.mockResolvedValue({
      reference: "PT-1001",
      service: "POLICE_CERT",
      stage: "SUBMITTED",
      receivedOn: parseDateOnly("2026-12-24"), // due 2027-01-07 < 2027-01-11
      heldFrom: null,
    });

    const res = await postTrackRoute(
      makeTrackRequest({
        reference: "PT-1001",
        email: "asha.menon@example.com",
      })
    );

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.estimatedTargetDate).toBeNull();
    expect(data.targetDateNote).toMatch(/passed/i);
    expect(data.statusLabel).toBe("Submitted to authority");
  });

  it("returns null estimatedTargetDate for overdue ON_HOLD orders without implying SLA paused", async () => {
    mockPrisma.order.findFirst.mockResolvedValue({
      reference: "PT-1009",
      service: "POLICE_CERT",
      stage: "ON_HOLD",
      receivedOn: parseDateOnly("2026-12-23"), // due 2027-01-06 < 2027-01-11
      heldFrom: "DOCS_CHECKED",
    });

    const res = await postTrackRoute(
      makeTrackRequest({
        reference: "PT-1009",
        email: "owen.clarke@example.com",
      })
    );

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.statusLabel).toBe("On hold");
    expect(data.estimatedTargetDate).toBeNull();
    expect(data.targetDateNote).toMatch(/passed/i);
    expect(data.statusDescription).not.toMatch(/clock|stop|pause/i);
  });

  it("returns null estimatedTargetDate for delivered orders (both past and future target)", async () => {
    const deliveredOrders = [
      {
        reference: "PT-1005",
        service: "APOSTILLE",
        stage: "DELIVERED",
        receivedOn: parseDateOnly("2026-12-21"), // due 2026-12-30
        heldFrom: null,
      },
      {
        reference: "PT-1099",
        service: "POLICE_CERT",
        stage: "DELIVERED",
        receivedOn: parseDateOnly("2027-01-11"), // due 2027-01-25 (future)
        heldFrom: null,
      },
    ];

    for (const order of deliveredOrders) {
      mockPrisma.order.findFirst.mockResolvedValue(order);

      const res = await postTrackRoute(
        makeTrackRequest({
          reference: order.reference,
          email: "customer@example.com",
        })
      );

      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.estimatedTargetDate).toBeNull();
      expect(data.targetDateNote).toMatch(/delivered/i);
      expect(data.progress.steps.every((s: { completed: boolean }) => s.completed)).toBe(true);
    }
  });

  it("uses configured REFERENCE_DATE rather than wall-clock time", async () => {
    vi.stubEnv("REFERENCE_DATE", "2027-01-13");
    mockPrisma.order.findFirst.mockResolvedValue({
      reference: "PT-1003",
      service: "FINGERPRINT",
      stage: "RECEIVED",
      receivedOn: parseDateOnly("2027-01-07"), // due 2027-01-12 < 2027-01-13
      heldFrom: null,
    });

    const res = await postTrackRoute(
      makeTrackRequest({
        reference: "PT-1003",
        email: "mei.tanaka@example.com",
      })
    );

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.estimatedTargetDate).toBeNull();
    expect(data.targetDateNote).toMatch(/passed/i);
  });

  it("returns identical generic 404 responses for wrong email and unknown reference", async () => {
    mockPrisma.order.findFirst.mockResolvedValue(null);

    const wrongEmailRes = await postTrackRoute(
      makeTrackRequest({
        reference: "PT-1001",
        email: "wrong@example.com",
      })
    );
    const unknownRefRes = await postTrackRoute(
      makeTrackRequest({
        reference: "PT-9999",
        email: "nobody@example.com",
      })
    );

    expect(wrongEmailRes.status).toBe(404);
    expect(unknownRefRes.status).toBe(404);

    const wrongEmailBody = await wrongEmailRes.json();
    const unknownRefBody = await unknownRefRes.json();
    expect(wrongEmailBody).toEqual(unknownRefBody);
    expect(wrongEmailBody.error.code).toBe("TRACKING_NOT_FOUND");
  });

  it("rejects missing credentials, invalid email, and unexpected fields with 400", async () => {
    const missing = await postTrackRoute(makeTrackRequest({ reference: "PT-1001" }));
    expect(missing.status).toBe(400);

    const invalidEmail = await postTrackRoute(
      makeTrackRequest({ reference: "PT-1001", email: "not-an-email" })
    );
    expect(invalidEmail.status).toBe(400);

    const extraField = await postTrackRoute(
      makeTrackRequest({ reference: "PT-1001", email: "a@b.com", extra: true })
    );
    expect(extraField.status).toBe(400);
    expect(mockPrisma.order.findFirst).not.toHaveBeenCalled();
  });
});
