const fs = require("fs");
const path = require("path");
const { z } = require("zod");

//read the input from the terminal
const inputFile = process.argv[2];
const outputDir = process.argv[3];

if (!inputFile || !outputDir) {
  console.error("Usage: node clean.js <inputFile> <outputDir>");
  process.exit(1);
}

if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

// ============================================================
// STEP 1: NORMALIZER FUNCTIONS
// These run BEFORE Zod — they fix the raw messy strings
// so Zod only has to validate, not guess.
// ============================================================

function titleCase(str) {
  if (!str || str.trim() === "") return "";
  return str
    .trim()
    .split(" ")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

function normalizeDate(raw) {
  if (!raw || raw.trim() === "") return null;
  raw = raw.trim();

  // YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = raw.match(/^(\d{4})[-\/](\d{2})[-\/](\d{2})$/);
  if (isoMatch) {
    const [_, y, m, d] = isoMatch;
    if (parseInt(m) > 12 || parseInt(d) > 31) return null; // invalid like 2026-13-01
    return `${y}-${m}-${d}`;
  }

  // DD-MM-YYYY
  const dmyMatch = raw.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (dmyMatch) {
    const [_, d, m, y] = dmyMatch;
    return `${y}-${m}-${d}`;
  }

  // "Jan 10 2026" — let JS try it
  const attempt = new Date(raw);
  if (!isNaN(attempt)) return attempt.toISOString().slice(0, 10);

  return null;
}

function normalizeWatchTime(raw) {
  if (!raw || raw.trim() === "") return null;
  // Strip everything that isn't a digit, minus sign, or decimal point
  const stripped = raw.toString().replace(/[^0-9.-]/g, "");
  const num = parseFloat(stripped);
  if (isNaN(num) || num < 0) return null;
  return num;
}

function normalizeFeedback(raw) {
  if (!raw || raw.trim() === "" || raw.trim().toLowerCase() === "n/a")
    return null;
  return raw.trim().toLowerCase;
}

// ============================================================
// STEP 2: ZOD SCHEMA
// Zod validates the already-normalized values.
// If something still doesn't fit, it rejects the field.
// ============================================================


// create a zod object that holds the criteria for each column. For example, UserID should be a positive integer, Name should be a non-empty string, Team can be a non-empty string or null, VideoWatched can be a non-empty string or null, DateWatched should match the YYYY-MM-DD format or be null, WatchTime should be a non-negative number or null, and Feedback can be a non-empty string or null.
const RowSchema = z.object({
  UserID: z.number().int().positive(),
  Name: z.string().min(1),
  Team: z.string().min(1).nullable(),
  VideoWatched: z.string().min(1).nullable(),
  DateWatched: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format")
    .nullable(),
  WatchTime: z.number().nonnegative().nullable(),
  Feedback: z.string().min(1).nullable(),
});

// ============================================================
// STEP 3: PARSE THE CSV
// Split lines, split fields, run normalizers, then Zod.
// ============================================================

const raw = fs.readFileSync(inputFile, "utf8");
const lines = raw.trim().split("\n");
// Skip header row (index 0)
const dataLines = lines.slice(1);

const cleaned = [];
const log = []; // Data Cleaning Log

dataLines.forEach((line, i) => {
  const rowNum = i + 2; // +2 because row 1 is the header
  const [UserID, Name, Team, VideoWatched, DateWatched, WatchTime, Feedback] =
    line.split(",");

  // Build the normalized (pre-Zod) object
  const normalized = {
    UserID: parseInt(UserID),
    Name: titleCase(Name),
    Team: titleCase(Team) || null,
    VideoWatched: VideoWatched?.trim() || null,
    DateWatched: normalizeDate(DateWatched),
    WatchTime: normalizeWatchTime(WatchTime),
    Feedback: normalizeFeedback(Feedback),
  };

  // Run Zod validation
  const result = RowSchema.safeParse(normalized);

  if (result.success) {
    cleaned.push(result.data);
  } else {
    // Row has Zod errors — push it anyway with nulls, but log the issues
    cleaned.push(normalized);
    const issues = result.error.issues.map(
      (e) => `${e.path[0]}: ${e.message}`
    );
    log.push({ row: rowNum, UserID: normalized.UserID, issues });
  }
});

// ============================================================
// STEP 4: OUTPUT
// ============================================================

// CSV
const csvHeader = "UserID,Name,Team,VideoWatched,DateWatched,WatchTime,Feedback";
const csvRows = cleaned.map(
  (r) =>
    `${r.UserID},${r.Name},${r.Team ?? ""},${r.VideoWatched ?? ""},${r.DateWatched ?? ""},${r.WatchTime ?? ""},${r.Feedback ?? ""}`
);

//create files and write to them
const csvPath = path.join(outputDir, "clean_video_data.csv");
const jsonPath = path.join(outputDir, "clean_video_data.json");

fs.writeFileSync(csvPath, [csvHeader, ...csvRows].join("\n"));
fs.writeFileSync(jsonPath, JSON.stringify(cleaned, null, 2));

// Log
console.log("\n✅ Cleaned", cleaned.length, "rows\n");
if (log.length > 0) {
  console.log("⚠️  Rows with validation issues:");
  log.forEach(({ row, UserID, issues }) => {
    console.log(`  Row ${row} (UserID ${UserID}):`);
    issues.forEach((i) => console.log(`    - ${i}`));
  });
} else {
  console.log("No validation issues found.");
}

console.log("\nFiles written: clean_video_data.csv, clean_video_data.json");