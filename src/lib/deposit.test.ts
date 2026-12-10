import { describe, expect, it } from "vitest";
import { balanceDueOnTheDayKes, calculateDepositKes } from "@/lib/deposit";

describe("calculateDepositKes", () => {
  it("is 30% when that is already a round amount", () => {
    expect(calculateDepositKes(42000)).toBe(12600);
    expect(calculateDepositKes(35000)).toBe(10500);
  });

  it("rounds up to the next KES 100", () => {
    expect(calculateDepositKes(10001)).toBe(3100);
    expect(calculateDepositKes(100)).toBe(100);
  });

  it("is zero for a zero total", () => {
    expect(calculateDepositKes(0)).toBe(0);
  });

  it("leaves the remainder due on the day", () => {
    expect(balanceDueOnTheDayKes(42000, 12600)).toBe(29400);
    expect(balanceDueOnTheDayKes(100, 100)).toBe(0);
  });

  it("is zero for a zero total", () =>{
    expect(calculateDepositKes(0)).toBe(0);
  });

  it("is always a multiple of 100 and never short of 30%",() => {
    for (let total = 0; total <= 5000; total += 1) {
        const deposit = calculateDepositKes(total);

        expect(deposit % 100).toBe(0);
        expect(deposit * 10).toBeGreaterThanOrEqual(total * 3);
        expect(deposit *10 - total * 3).toBeLessThan(1000);
    }
  });

  });