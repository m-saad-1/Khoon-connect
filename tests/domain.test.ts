import { describe, expect, it } from "vitest";
import {
  BLOOD_COMPATIBILITY,
  BLOOD_GROUPS,
  compatibleDonorGroups,
} from "@/lib/domain";
import { getDonorEligibility, isCompatible } from "@/lib/eligibility";
import { parseIntakeRules } from "@/lib/intake";
import { createDonorMessage } from "@/lib/messages";
import { haversineKm, scoreDonor } from "@/lib/scoring";

describe("red-cell compatibility", () => {
  it("matches the complete recipient-to-donor compatibility table", () => {
    expect(compatibleDonorGroups("O-")).toEqual(["O-"]);
    expect(compatibleDonorGroups("O+")).toEqual(["O+", "O-"]);
    expect(compatibleDonorGroups("A-")).toEqual(["A-", "O-"]);
    expect(compatibleDonorGroups("A+")).toEqual(["A+", "A-", "O+", "O-"]);
    expect(compatibleDonorGroups("B-")).toEqual(["B-", "O-"]);
    expect(compatibleDonorGroups("B+")).toEqual(["B+", "B-", "O+", "O-"]);
    expect(compatibleDonorGroups("AB-")).toEqual(["AB-", "A-", "B-", "O-"]);
    expect(compatibleDonorGroups("AB+")).toEqual([...BLOOD_GROUPS]);
    expect(Object.keys(BLOOD_COMPATIBILITY)).toHaveLength(8);
  });

  it("rejects incompatible donors and recognizes O-negative as universal red-cell donor", () => {
    expect(isCompatible("B+", "O-")).toBe(true);
    expect(isCompatible("B+", "A+")).toBe(false);
    expect(isCompatible("AB+", "A-")).toBe(true);
  });
});

describe("donor eligibility", () => {
  const now = new Date("2026-12-10T12:00:00.000Z");
  const base = {
    dateOfBirth: "1990-06-15",
    weightKg: 55,
    lastDonationAt: "2026-09-10T12:00:00.000Z",
    isAvailable: true,
  };

  it("enforces the full 90-day donation interval and permits the critical anti-spam exception", () => {
    expect(getDonorEligibility({ ...base, lastDonationAt: "2026-09-12T12:00:00.000Z" }, now).eligible).toBe(false);
    expect(getDonorEligibility({
      ...base,
      lastContactedAt: "2026-12-08T12:00:00.000Z",
    }, now, "urgent").eligible).toBe(false);
    expect(getDonorEligibility({
      ...base,
      lastContactedAt: "2026-12-08T12:00:00.000Z",
    }, now, "critical").eligible).toBe(true);
  });

  it("enforces age, weight, availability, and reports days to eligibility", () => {
    const underage = getDonorEligibility({ ...base, dateOfBirth: "2010-01-01" }, now);
    expect(underage.reasons).toContain("Must be at least 18 years old");
    expect(getDonorEligibility({ ...base, weightKg: 49 }, now).eligible).toBe(false);
    expect(getDonorEligibility({ ...base, isAvailable: false }, now).eligible).toBe(false);
    const recovering = getDonorEligibility({ ...base, lastDonationAt: "2026-10-01T12:00:00.000Z" }, now);
    expect(recovering.daysUntilEligible).toBeGreaterThan(0);
  });
});

describe("request intake parser", () => {
  it("parses Roman Urdu and does not mistake the unit count for the time", () => {
    const result = parseIntakeRules(
      "B- chahiye, Lady Reading Hospital, kal subah 10 baje, 2 bottles",
    );
    expect(result.blood_group).toBe("B-");
    expect(result.units_needed).toBe(2);
    expect(result.hospital_name).toBe("Lady Reading Hospital");
    expect(result.parsed_by).toBe("rules");
    expect(new Date(result.needed_by).getUTCHours()).toBe(5);
  });

  it.each([
    ["B neg", "B-"],
    ["b manfi", "B-"],
    ["A positive", "A+"],
    ["AB-", "AB-"],
  ])("recognizes %s", (groupText, expected) => {
    const result = parseIntakeRules(`${groupText} blood at LRH tomorrow, 1 unit`);
    expect(result.blood_group).toBe(expected);
    expect(result.hospital_name).toBe("Lady Reading Hospital");
  });

  it("requires a recognized blood group and hospital", () => {
    expect(() => parseIntakeRules("Need blood tomorrow")).toThrow("valid blood group");
    expect(() => parseIntakeRules("B+ needed at an unknown hospital")).toThrow("recognized Peshawar hospital");
  });
});

describe("donor ranking and message templates", () => {
  it("ranks exact matches ahead of compatible matches at equal distance and history", () => {
    const exact = scoreDonor({
      donorGroup: "B+",
      recipientGroup: "B+",
      distanceKm: 5,
      reliability: 0.5,
      daysSinceDonation: 180,
      daysSinceContact: null,
    });
    const compatible = scoreDonor({
      donorGroup: "O+",
      recipientGroup: "B+",
      distanceKm: 5,
      reliability: 0.5,
      daysSinceDonation: 180,
      daysSinceContact: null,
    });
    expect(exact.score).toBeGreaterThan(compatible.score);
    expect(exact.score).toBeLessThanOrEqual(100);
    expect(exact.reason).toContain("exact blood-group match");
  });

  it("computes city-scale distances and includes response links in both templates", () => {
    expect(haversineKm({ latitude: 34.0, longitude: 71.5 }, { latitude: 34.01, longitude: 71.5 })).toBeGreaterThan(1);
    const input = {
      firstName: "Ahmed",
      bloodGroup: "B-" as const,
      hospitalName: "Lady Reading Hospital",
      neededBy: "2026-12-11T05:00:00.000Z",
      responseLink: "https://example.test/r/token",
    };
    expect(createDonorMessage({ ...input, language: "en" })).toContain(input.responseLink);
    expect(createDonorMessage({ ...input, language: "ur" })).toContain(input.responseLink);
  });
});
