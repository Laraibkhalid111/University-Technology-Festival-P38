import { expect, it } from "vitest";
import { invoiceAt } from "../../services/invoices.js";
import { localDatabaseUri } from "../../utils/localDatabase.js";

const window = { openingMinute: 100, closingMinute: 160 };

it.each([[129, 15, 9], [130, 0, 10], [131, 0, 10]])(
  "I01 compares minute %i strictly with the registration midpoint", (minute, discountPercent, charge) => {
    expect(invoiceAt({ ...window, fee: 10 }, minute)).toMatchObject({ charge, discountPercent, confirmedMinute: minute });
  });

it.each([[9, 8], [10, 9], [11, 9], [0, 0], [7000, 5950]])(
  "I02 rounds discounted fee %i to %i, half up", (fee, charge) => {
    expect(invoiceAt({ ...window, fee }, 100)).toMatchObject({ charge, settled: charge === 0 });
  });

it("I03 handles fractional midpoints without rounding them and rejects missing historical values", () => {
  expect(invoiceAt({ ...window, closingMinute: 159, fee: 100 }, 129).charge).toBe(85);
  expect(invoiceAt({ ...window, closingMinute: 159, fee: 100 }, 130).charge).toBe(100);
  expect(invoiceAt({ ...window, fee: 100 }, undefined)).toBeNull();
  expect(invoiceAt({ ...window, fee: 100 }, 160)).toBeNull();
  expect(invoiceAt({ openingMinute: 100, fee: 100 }, 130)).toBeNull();
  expect(invoiceAt(window, 130)).toBeNull();
});

it.each(["mongodb+srv://example.invalid/fifth_dimension_task3", "mongodb://example.invalid:27017/fifth_dimension_task3",
  "mongodb://127.0.0.1:27017/production", "mongodb://127.0.0.1:27017,example.invalid:27017/fifth_dimension_test",
  "mongodb://127.0.0.1:27017/fifth_dimension_test?directConnection=false", ""])(
  "D01 rejects an unapproved local-maintenance target %s", target => {
    expect(() => localDatabaseUri(target)).toThrow(/isolated/);
  });

it("D02 accepts a separately named loopback replica-set target", () => {
  const target = "mongodb://127.0.0.1:27017/fifth_dimension_task3?replicaSet=local";
  expect(localDatabaseUri(target)).toBe(target);
});
