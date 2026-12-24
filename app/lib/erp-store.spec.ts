import { describe, expect, it, beforeEach } from "vitest";
import { invoiceBalance, invoiceTdsTotal, isInterState, poolFor, royaltyBalance, royaltyMonthly, royaltyYearly, useErp, yardClosing, type MoveInput } from "./erp-store";

const base = (over: Partial<MoveInput>): MoveInput => ({
  kind: "customer",
  siteId: 1,
  target: "NTPC Ltd",
  material: "Coking Coal",
  date: "2026-12-10",
  qty: 1,
  loss: 0,
  rate: 100,
  gstRate: 0,
  docNo: "INV-1",
  details: {},
  ...over,
});

describe("erp-store movement rules", () => {
  beforeEach(() => {
    useErp.getState().resetAllData();
    useErp.getState().recordRoyaltyEntry({ siteId: 1, kind: "Paid", date: "01-Dec-2026", qty: 1000, challan: "CH-INIT", ref: "REF-INIT" });
    useErp.getState().addProductionDay({ siteId: 1, date: "01-Dec-2026", material: "Coking Coal", produced: 500 });
    useErp.getState().setTestStatus(1, "01-Dec-2026", "Approved", "Tester");
    useErp.getState().addParty({ name: "NTPC Ltd", gstin: "", address: "Delhi" });
  });

  it("starts completely empty except locations when reset", () => {
    useErp.getState().resetAllData();
    const s = useErp.getState();
    expect(s.sites).toHaveLength(9);
    expect(s.days).toHaveLength(0);
    expect(s.royaltyEntries).toHaveLength(0);
    expect(s.parties).toHaveLength(4);
    expect(s.yards).toHaveLength(0);
    expect(s.items).toHaveLength(0);
    expect(s.movements).toHaveLength(0);
    expect(poolFor(s, 1)).toBe(0);
    expect(royaltyBalance(s, 1)).toBe(0);
  });

  it("requires royalty balance before production and consumes it", () => {
    const { addProductionDay, recordRoyaltyEntry, days } = useErp.getState();
    const before = royaltyBalance(useErp.getState(), 1);
    expect(addProductionDay({ siteId: 1, date: "20-Jan-2027", material: "Coking Coal", produced: before + 1 })).toMatch(/Royalty balance/);
    expect(recordRoyaltyEntry({ siteId: 1, kind: "Paid", date: "20-Jan-2027", qty: 120, challan: "CH-1", ref: "" })).toMatch(/required/);
    expect(recordRoyaltyEntry({ siteId: 1, kind: "Paid", date: "20-Jan-2027", qty: 120, challan: "CH-1", ref: "UTR-1" })).toBeNull();
    expect(royaltyBalance(useErp.getState(), 1)).toBeCloseTo(before + 120);
    expect(addProductionDay({ siteId: 1, date: "21-Jan-2027", material: "Coking Coal", produced: 120 })).toBeNull();
    expect(royaltyBalance(useErp.getState(), 1)).toBeCloseTo(before);
    const added = useErp.getState().days.find((d) => d.siteId === 1 && d.date === "21-Jan-2027");
    expect(added).toMatchObject({ produced: 120, royaltyDue: 0, royaltyPaid: 120, testStatus: "Pending Testing" });
    expect(addProductionDay({ siteId: 1, date: "21-Jan-2027", material: "Coking Coal", produced: 50 })).toMatch(/already exists/);
    expect(addProductionDay({ siteId: 1, date: "12-Dec-2026", material: "Coking Coal", produced: 0 })).toMatch(/greater than zero/);
    expect(days.length).toBeGreaterThan(0);
  });

  it("rejects quantity above eligible pool", () => {
    const available = poolFor(useErp.getState(), 1);
    expect(available).toBeGreaterThan(0);
    const err = useErp.getState().createMovement(base({ qty: available + 1 }));
    expect(err).toMatch(/Only/);
  });

  it("rejects a duplicate document number", () => {
    const { createMovement } = useErp.getState();
    expect(createMovement(base({ docNo: "INV-DUP" }))).toBeNull();
    expect(createMovement(base({ docNo: "INV-DUP" }))).toMatch(/already exists/);
  });

  it("links several vehicles to one invoice and checks the totals", () => {
    const { createMovement } = useErp.getState();
    const veh = (slipNo: string, net: number, grn = net) => ({ vehicleNo: `V-${slipNo}`, lrNo: `LR-${slipNo}`, driver: "D", date: "2026-12-10", slipNo, gross: net + 10, tare: 10, net, grn });
    expect(createMovement(base({ qty: 5, docNo: "INV-MV", dispatches: [veh("S1", 2), veh("S2", 3)] }))).toBeNull();
    const m = useErp.getState().movements[0]!;
    expect(m.dispatches).toHaveLength(2);
    expect(m.taxable).toBeCloseTo(500);
    expect(createMovement(base({ qty: 4, docNo: "INV-BAD", dispatches: [veh("S3", 2), veh("S4", 3)] }))).toMatch(/must equal/);
    expect(createMovement(base({ qty: 2, docNo: "INV-SLIP", dispatches: [veh("S1", 2)] }))).toMatch(/already used/);
  });

  it("derives lost in transit from vehicle GRN quantities", () => {
    const { createMovement } = useErp.getState();
    const veh = (slipNo: string, net: number, grn: number) => ({ vehicleNo: `V-${slipNo}`, lrNo: "LR", driver: "D", date: "2026-12-10", slipNo, gross: net + 10, tare: 10, net, grn });
    expect(createMovement(base({ qty: 5, loss: 1, docNo: "INV-GRN", dispatches: [veh("G1", 2, 1.5), veh("G2", 3, 2.5)] }))).toBeNull();
    expect(useErp.getState().movements[0]!.taxable).toBeCloseTo(400);
    expect(createMovement(base({ qty: 5, loss: 0.5, docNo: "INV-GRN2", dispatches: [veh("G3", 2, 1.5), veh("G4", 3, 2.5)] }))).toMatch(/Lost in transit/);
  });

  it("caps customer payments at the invoice balance", () => {
    const { createMovement, recordCustomerPayment } = useErp.getState();
    expect(createMovement(base({ qty: 1, rate: 100, gstRate: 0, docNo: "INV-PAY" }))).toBeNull();
    const id = useErp.getState().movements[0]!.id;
    expect(recordCustomerPayment({ siteId: 1, movementId: id, date: "2026-12-10", amount: 60, mode: "NEFT", ref: "UTR1" })).toBeNull();
    expect(recordCustomerPayment({ siteId: 1, movementId: id, date: "2026-12-10", amount: 50, mode: "NEFT", ref: "UTR2" })).toMatch(/exceeds/);
  });

  it("reduces source pool on dispatch", () => {
    const before = poolFor(useErp.getState(), 1);
    expect(useErp.getState().createMovement(base({ qty: 1, docNo: "INV-2" }))).toBeNull();
    expect(poolFor(useErp.getState(), 1)).toBeCloseTo(before - 1);
  });

  it("adds GST on top of the taxable value and keeps GST per document", () => {
    const { createMovement, setGstResult } = useErp.getState();
    expect(createMovement(base({ qty: 2, rate: 100, gstRate: 5, docNo: "INV-GST" }))).toBeNull();
    const m = useErp.getState().movements[0]!;
    expect(m.taxable).toBeCloseTo(200);
    expect(m.gstAmount).toBeCloseTo(10);
    expect(m.total).toBeCloseTo(210);
    expect(setGstResult(m.id, "E-invoice", { status: "Failed", message: "timeout" })).toBeNull();
    expect(useErp.getState().movements[0]!.gst["E-invoice"].status).toBe("Failed");
    expect(useErp.getState().movements[0]!.gst["E-way Bill"].status).toBe("Not Submitted");
  });

  it("does not overwrite a generated e-invoice", () => {
    const { createMovement, setGstResult } = useErp.getState();
    expect(createMovement(base({ docNo: "INV-GEN" }))).toBeNull();
    const id = useErp.getState().movements[0]!.id;
    expect(setGstResult(id, "E-invoice", { status: "Generated", message: "IRN ok" })).toBeNull();
    expect(setGstResult(id, "E-invoice", { status: "Failed", message: "late" })).toMatch(/already generated/);
  });

  it("holds own-location stock in transit until receipt is confirmed", () => {
    const { createMovement, receiveTransfer } = useErp.getState();
    const destBefore = poolFor(useErp.getState(), 2);
    expect(createMovement(base({ kind: "own", target: "Location 2", toSiteId: 2, qty: 2, loss: 0.5, docNo: "TR-1" }))).toBeNull();
    expect(poolFor(useErp.getState(), 2)).toBe(destBefore);
    const id = useErp.getState().movements[0]!.id;
    receiveTransfer(id);
    expect(poolFor(useErp.getState(), 2)).toBeCloseTo(destBefore + 1.5);
  });

  it("builds a monthly royalty statement that closes at the live balance", () => {
    const { recordRoyaltyEntry, addProductionDay } = useErp.getState();
    recordRoyaltyEntry({ siteId: 3, kind: "Paid", date: "05-Feb-2027", qty: 500, challan: "CH-9", ref: "UTR-9", document: "challan.pdf" });
    addProductionDay({ siteId: 3, date: "07-Feb-2027", material: "Laterite", produced: 200 });
    addProductionDay({ siteId: 3, date: "09-Mar-2027", material: "Laterite", produced: 100 });
    const rows = royaltyMonthly(useErp.getState(), 3);
    const feb = rows.find((r) => r.month === "2027-02")!;
    const mar = rows.find((r) => r.month === "2027-03")!;
    expect(feb).toMatchObject({ purchased: 500, consumed: 200 });
    expect(feb.opening + feb.purchased - feb.consumed).toBeCloseTo(feb.closing);
    expect(mar.opening).toBeCloseTo(feb.closing);
    expect(mar.closing).toBeCloseTo(royaltyBalance(useErp.getState(), 3));
    expect(useErp.getState().royaltyEntries[useErp.getState().royaltyEntries.length - 1]?.document).toBe("challan.pdf");
  });

  it("applies the optional minimum stock only when it is set", () => {
    const { setMinStock, createMovement } = useErp.getState();
    expect(setMinStock(1, 0)).toMatch(/greater than zero/);
    const available = poolFor(useErp.getState(), 1);
    expect(setMinStock(1, available - 0.5)).toBeNull();
    expect(createMovement(base({ qty: 1, docNo: "INV-MIN" }))).toMatch(/at least/);
    expect(setMinStock(1, null)).toBeNull();
    expect(createMovement(base({ qty: 1, docNo: "INV-MIN" }))).toBeNull();
  });

  it("validates item HSN and SAC codes", () => {
    const { addItem } = useErp.getState();
    expect(addItem({ name: "Laterite", description: "", kind: "Goods", code: "12", gstRate: 5 })).toMatch(/HSN/);
    expect(addItem({ name: "Haulage", description: "", kind: "Service", code: "2505", gstRate: 18 })).toMatch(/SAC/);
    expect(addItem({ name: "Laterite", description: "Red earth", kind: "Goods", code: "25059000", gstRate: 5 })).toBeNull();
    expect(addItem({ name: "laterite", description: "", kind: "Goods", code: "25059000", gstRate: 5 })).toMatch(/already exists/);
  });

  it("enforces contracted PO quantity for a party and material", () => {
    const { addParty, addPurchaseOrder, createMovement, parties } = useErp.getState();
    expect(addParty({ name: "Test Buyer", gstin: "12ABCDE", address: "Raipur" })).toMatch(/GSTIN/);
    expect(addParty({ name: "Test Buyer", gstin: "", address: "Raipur" })).toBeNull();
    const party = useErp.getState().parties.find((p) => p.name === "Test Buyer")!;
    expect(parties.length).toBeGreaterThan(0);
    expect(addPurchaseOrder({ partyId: party.id, poNo: "PO-1", date: "01-Jan-2027", material: "Coking Coal", contractQty: 2, rate: 900 })).toBeNull();
    expect(createMovement(base({ target: "Test Buyer", qty: 3, docNo: "INV-PO-1" }))).toMatch(/left on its PO/);
    expect(createMovement(base({ target: "Test Buyer", qty: 2, docNo: "INV-PO-2" }))).toBeNull();
    expect(createMovement(base({ target: "Test Buyer", qty: 0.5, docNo: "INV-PO-3" }))).toMatch(/left on its PO/);
  });

  it("limits stockyard receipts to the storage capacity", () => {
    const { addStockyard, createMovement } = useErp.getState();
    expect(addStockyard({ name: "Stockyard Z", capacity: 5, opening: 1 })).toBeNull();
    expect(addStockyard({ name: "Stockyard Z", capacity: 5, opening: 0 })).toMatch(/already exists/);
    expect(createMovement(base({ kind: "stockyard", target: "Stockyard Z", qty: 5, docNo: "CH-Z1" }))).toMatch(/capacity/);
    expect(createMovement(base({ kind: "stockyard", target: "Stockyard Z", qty: 4, docNo: "CH-Z2" }))).toBeNull();
  });

  it("adds a new mine/location with optional GST details", () => {
    const { addSite } = useErp.getState();
    const before = useErp.getState().sites.length;
    expect(addSite({ name: "Location 10", place: "Korba, CG", mineral: "Bauxite", gstin: "22AAAAA0000A1Z5", address: "Korba Industrial Area" })).toBeNull();
    const sites = useErp.getState().sites;
    expect(sites.length).toBe(before + 1);
    const added = sites.find((s) => s.name === "Location 10")!;
    expect(useErp.getState().siteGst[added.id]).toMatchObject({ gstin: "22AAAAA0000A1Z5", address: "Korba Industrial Area" });
  });

  it("builds yearly royalty statement and deducts stockyard sales from stockyard balance", () => {
    const { addStockyard, createMovement, recordCustomerPayment, setMovementSignature } = useErp.getState();
    const years = royaltyYearly(useErp.getState(), 1);
    expect(years.length).toBeGreaterThan(0);

    expect(addStockyard({ name: "Stockyard Y", capacity: 100, opening: 10, siteId: 1 })).toBeNull();
    const prodBefore = poolFor(useErp.getState(), 1);
    expect(createMovement(base({ kind: "customer", source: "stockyard", sourceYard: "Stockyard Y", qty: 12, docNo: "INV-SY-OVER" }))).toMatch(/only has 10.00 T/);
    expect(createMovement(base({ kind: "customer", source: "stockyard", sourceYard: "Stockyard Y", qty: 4, rate: 100, gstRate: 0, docNo: "INV-SY-1", footnote: "Custom footnote" }))).toBeNull();
    expect(poolFor(useErp.getState(), 1)).toBeCloseTo(prodBefore);
    const yard = useErp.getState().yards.find((y) => y.name === "Stockyard Y")!;
    expect(yardClosing(yard, useErp.getState().movements)).toBeCloseTo(6);

    const inv = useErp.getState().movements[0]!;
    setMovementSignature(inv.id, "data:image/png;base64,abc");
    expect(useErp.getState().movements[0]!.signature).toBe("data:image/png;base64,abc");
    expect(recordCustomerPayment({ siteId: 1, movementId: inv.id, date: "2026-12-10", amount: 380, tds: 20, mode: "NEFT", ref: "UTR-TDS" })).toBeNull();
    expect(invoiceTdsTotal(inv, useErp.getState().customerPayments)).toBeCloseTo(20);
    expect(invoiceBalance(inv, useErp.getState().customerPayments)).toBeCloseTo(0);
  });

  it("detects inter-state vs intra-state supply for IGST vs CGST+SGST", () => {
    expect(isInterState({ sourceGstin: "20AAAAA0000A1Z5", buyerGstin: "27BBBBB0000B1Z5" })).toBe(true);
    expect(isInterState({ sourceGstin: "20AAAAA0000A1Z5", buyerGstin: "20BBBBB0000B1Z5" })).toBe(false);
    expect(isInterState({ sourcePlace: "Dhanbad, Jharkhand", destination: "Mumbai, Maharashtra" })).toBe(true);
    expect(isInterState({ sourcePlace: "Dhanbad, Jharkhand", destination: "Ranchi, Jharkhand" })).toBe(false);
  });
});
