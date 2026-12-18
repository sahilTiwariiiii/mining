const PLACES = [
  "Dhanbad, Jharkhand",
  "Ramgarh, Jharkhand",
  "Hazaribagh, Jharkhand",
  "Chatra, Jharkhand",
  "Bokaro, Jharkhand",
  "Giridih, Jharkhand",
  "Sundargarh, Odisha",
  "Keonjhar, Odisha",
  "Angul, Odisha",
];

export const SITES = Array.from({ length: 9 }, (_, i) => {
  const n = i + 1;
  const days = Array.from({ length: 7 }, (_, d) => {
    const produced = 380 + ((n * 37 + d * 53) % 220);
    const royaltyPaid = d % 3 === 0 ? 0 : produced;
    return { date: `${String(10 - d).padStart(2, "0")}-Dec-2026`, produced, royaltyPaid, royaltyDue: produced - royaltyPaid };
  });
  return { id: n, name: `Location ${n}`, place: PLACES[i] ?? "", mineral: n % 2 ? "Coking Coal" : "Thermal Coal", days };
});

export const OFFICES = [
  { id: 1, name: "Office 1 - Head Office", city: "Ranchi" },
  { id: 2, name: "Office 2 - Sales & Accounts", city: "Kolkata" },
];

export const CUSTOMERS = ["NTPC Ltd", "Tata Steel", "JSW Energy", "Adani Power"];
export const STOCKYARDS = ["Stockyard A", "Stockyard B", "Stockyard C"];

export const CHEQUES: [string, string, string, string, string, string][] = [
  ["CHQ-778120", "NTPC Ltd", "Received", "86,00,000", "12-Dec-2026", "Pending"],
  ["CHQ-660412", "BEML Spares", "Issued", "6,20,000", "09-Dec-2026", "Cleared"],
  ["CHQ-778099", "Tata Steel", "Received", "2,40,00,000", "08-Dec-2026", "Bounced"],
];
