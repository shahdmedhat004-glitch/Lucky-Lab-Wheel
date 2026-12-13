import { describe, expect, it } from "vitest";
import { entriesToCsv } from "@/lib/csv";

describe("entries CSV", () => {
  it("exports the saved fields and escapes quotes", () => {
    const csv = entriesToCsv([
      {
        id: "entry-1",
        name: 'Shahd "QA"',
        phone: "01012345678",
        prize: "150 EGP off",
        created_at: "2026-12-13T20:00:00Z",
      },
    ]);
    expect(csv).toContain('"ID","Name","Mobile number","Prize","Created at"');
    expect(csv).toContain('"Shahd ""QA"""');
    expect(csv).toContain('"150 EGP off"');
  });

  it("prevents spreadsheet formulas in text cells", () => {
    const csv = entriesToCsv([
      {
        id: "entry-2",
        name: "=2+2",
        phone: "01012345678",
        prize: "CBC free",
        created_at: "2026-12-13T20:00:00Z",
      },
    ]);
    expect(csv).toContain('"\'=2+2"');
  });
});
