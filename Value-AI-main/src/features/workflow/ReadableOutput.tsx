import { useState } from "react";

type EvidenceRecord = Record<string, unknown>;

function record(value: unknown): EvidenceRecord | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as EvidenceRecord)
    : null;
}

function decode(value: unknown, depth = 0): unknown {
  if (depth > 4) return value;
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed.startsWith("{") || trimmed.startsWith("[") || trimmed.startsWith('"')) {
      try {
        return decode(JSON.parse(trimmed) as unknown, depth + 1);
      } catch {
        return value;
      }
    }
    return value;
  }

  const object = record(value);
  if (!object) return value;
  if (object["structuredContent"] != null) return decode(object["structuredContent"], depth + 1);

  const content = object["content"];
  if (Array.isArray(content)) {
    const text = content.flatMap((part) => {
      const item = record(part);
      return typeof item?.["text"] === "string" ? [decode(item["text"], depth + 1)] : [];
    });
    if (text.length === 1) return text[0];
    if (text.length > 1) return text;
  }

  if (
    typeof object["text"] === "string" &&
    Object.keys(object).every((key) =>
      ["text", "meta", "_meta", "type", "isError", "annotations"].includes(key),
    )
  ) {
    return decode(object["text"], depth + 1);
  }
  return value;
}

function safeOutput(output: EvidenceRecord): unknown {
  const data = output["data"] ?? output;
  return redact(decode(data));
}

function redact(value: unknown, key = ""): unknown {
  if (/(password|secret|token|credential|private.?key|api.?key)/i.test(key)) return "[REDACTED]";
  if (Array.isArray(value)) return value.map((item) => redact(item, key));
  const object = record(value);
  if (!object) return value;
  return Object.fromEntries(
    Object.entries(object).map(([itemKey, item]) => [itemKey, redact(item, itemKey)]),
  );
}

function label(key: string): string {
  return key
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function recordTitle(item: unknown, index: number): string {
  const object = record(item);
  if (!object) return `Record ${index + 1}`;
  for (const key of ["message", "title", "name", "summary", "key", "id"]) {
    const value = object[key];
    if (typeof value === "string" && value.trim()) return value;
  }
  return `Record ${index + 1}`;
}

function EvidenceList({ items, depth }: { items: unknown[]; depth: number }) {
  const [showAll, setShowAll] = useState(false);
  if (!items.length) return <p className="text-sm text-muted-foreground">No records returned.</p>;
  const visible = showAll ? items : items.slice(0, 10);
  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">
        {items.length} {items.length === 1 ? "record" : "records"}
      </p>
      {visible.map((item, index) => (
        <details
          key={index}
          className="rounded-xl border border-border bg-white/60 p-3"
          open={items.length === 1}
        >
          <summary className="cursor-pointer break-words text-sm font-medium leading-5">
            <span className="mr-2 text-xs text-muted-foreground">#{index + 1}</span>
            {recordTitle(item, index)}
          </summary>
          <div className="mt-3 border-t border-border pt-3">
            <EvidenceValue value={item} depth={depth + 1} />
          </div>
        </details>
      ))}
      {items.length > 10 ? (
        <button
          type="button"
          className="text-xs font-semibold text-primary hover:underline"
          onClick={() => setShowAll(!showAll)}
        >
          {showAll ? "Show fewer records" : `Show all ${items.length} records`}
        </button>
      ) : null}
    </div>
  );
}

function EvidenceValue({ value, depth = 0 }: { value: unknown; depth?: number }) {
  if (depth > 6)
    return <p className="text-xs text-muted-foreground">Open raw evidence for more detail.</p>;
  if (Array.isArray(value)) return <EvidenceList items={value} depth={depth} />;
  const object = record(value);
  if (object) {
    const entries = Object.entries(object);
    if (!entries.length)
      return <p className="text-sm text-muted-foreground">No fields returned.</p>;
    return (
      <div className="grid gap-2">
        {entries.map(([key, item]) => (
          <div key={key} className="min-w-0 rounded-lg border border-border/70 bg-white/55 p-3">
            <p className="mb-1 text-[11px] font-semibold text-muted-foreground">{label(key)}</p>
            <EvidenceValue value={item} depth={depth + 1} />
          </div>
        ))}
      </div>
    );
  }
  if (value === null || value === undefined || value === "") {
    return <span className="text-sm text-muted-foreground">Not provided</span>;
  }
  if (typeof value === "boolean") return <span className="text-sm">{value ? "Yes" : "No"}</span>;
  return <p className="whitespace-pre-wrap break-words text-sm leading-5">{String(value)}</p>;
}

export function ReadableOutput({ output }: { output: EvidenceRecord }) {
  const value = safeOutput(output);
  const empty =
    value === null ||
    value === undefined ||
    (record(value) && !Object.keys(value as EvidenceRecord).length);
  if (empty)
    return <p className="text-sm text-muted-foreground">The step returned no result details.</p>;
  return <EvidenceValue value={value} />;
}
