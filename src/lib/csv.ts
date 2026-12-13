export type CsvEntry = {
  id: string;
  name: string;
  phone: string;
  prize: string;
  created_at: string;
};

function csvCell(value: string): string {
  const safe = /^[=+\-@]/.test(value.trimStart()) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function entriesToCsv(entries: CsvEntry[]): string {
  const lines = [["ID", "Name", "Mobile number", "Prize", "Created at"].map(csvCell).join(",")];
  for (const entry of entries) {
    lines.push(
      [entry.id, entry.name, entry.phone, entry.prize, entry.created_at].map(csvCell).join(","),
    );
  }
  return lines.join("\r\n");
}
