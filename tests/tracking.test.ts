import { beforeEach, describe, expect, it, vi } from "vitest";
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

    expect(data.statusLabel).toBe("Paused — action needed");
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
