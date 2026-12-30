import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

interface NormalizedEndpoint {
  host: string;
  port: string;
  dbName: string;
  key: string;
}

function readLocalDotEnv(): Record<string, string> {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!existsSync(envPath)) {
    return {};
  }

  const values: Record<string, string> = {};
  const lines = readFileSync(envPath, "utf8").split(/\r?\n/);

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }

    const eqIndex = trimmed.indexOf("=");
    if (eqIndex < 1) {
      continue;
    }

    const key = trimmed.slice(0, eqIndex).trim();
    const rawValue = trimmed.slice(eqIndex + 1).trim();
    values[key] = rawValue.replace(/^['"]|['"]$/g, "");
  }

  return values;
}

function normalizePostgresEndpoint(rawUrl: string, label: string): NormalizedEndpoint {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error(`${label} is not a valid URL.`);
  }

  if (parsed.protocol !== "postgres:" && parsed.protocol !== "postgresql:") {
    throw new Error(`${label} must use the postgres:// or postgresql:// protocol.`);
  }

  const rawHost = parsed.hostname.toLowerCase().replace(/\.$/, "");
  if (!rawHost) {
    throw new Error(`${label} is missing a database host.`);
  }

  // Strip Neon's "-pooler" endpoint suffix on the first DNS label so pooler and
  // direct URLs for the same Neon branch compare as the same database endpoint.
  const hostLabels = rawHost.split(".");
  if (hostLabels[0]?.endsWith("-pooler")) {
    hostLabels[0] = hostLabels[0].slice(0, -"-pooler".length);
  }
  const host = hostLabels.join(".");

  const port = parsed.port || "5432";
  const dbName = decodeURIComponent(parsed.pathname.replace(/^\/+/, "")).toLowerCase();
  if (!dbName) {
    throw new Error(`${label} is missing a database name.`);
  }

  return {
    host,
    port,
    dbName,
    key: `${host}:${port}/${dbName}`,
  };
}

/**
 * Resolves TEST_DATABASE_URL and fails closed unless it is explicitly present
 * and points to a distinct PostgreSQL endpoint from DATABASE_URL.
 * Never logs or includes raw connection strings in error messages.
 */
export function resolveIsolatedTestDatabaseUrl(): string {
  const localEnv = readLocalDotEnv();
  const mainUrl = process.env.DATABASE_URL?.trim() || localEnv.DATABASE_URL?.trim() || "";
  const testUrl =
    process.env.TEST_DATABASE_URL?.trim() || localEnv.TEST_DATABASE_URL?.trim() || "";

  if (!testUrl) {
    throw new Error(
      "TEST_DATABASE_URL is required for PostgreSQL integration tests. Refusing to run."
    );
  }

  if (!mainUrl) {
    throw new Error(
      "DATABASE_URL is required to verify that TEST_DATABASE_URL targets a distinct database. Failing closed."
    );
  }

  const mainEndpoint = normalizePostgresEndpoint(mainUrl, "DATABASE_URL");
  const testEndpoint = normalizePostgresEndpoint(testUrl, "TEST_DATABASE_URL");

  if (mainEndpoint.key === testEndpoint.key) {
    throw new Error(
      "TEST_DATABASE_URL resolves to the same PostgreSQL endpoint as DATABASE_URL. Refusing to run integration tests."
    );
  }

  return testUrl;
}
