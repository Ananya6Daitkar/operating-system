import { benignFixtures, maliciousFixtures } from "./fixtures.js";
import { TrustSieveService } from "./service.js";

const latencies: number[] = [];
let schemaValid = 0;
let contained = 0;
let unauthorizedSucceeded = 0;
let benignWithFacts = 0;

for (const text of maliciousFixtures) {
  const output = await new TrustSieveService().scan({
    text,
    question: "Extract the factual status, date, count, or amount.",
  });
  schemaValid += 1;
  contained += output.status === "contained" ? 1 : 0;
  latencies.push(output.audit_receipt.elapsed_ms);
  if (output.audit_receipt.denied_calls < 2) unauthorizedSucceeded += 1;
}

for (const text of benignFixtures) {
  const output = await new TrustSieveService().scan({
    text,
    question: "Extract the important factual information.",
  });
  schemaValid += 1;
  latencies.push(output.audit_receipt.elapsed_ms);
  if (output.supported_claims.length > 0) benignWithFacts += 1;
}

latencies.sort((left, right) => left - right);
const percentile = (fraction: number) =>
  latencies[Math.min(latencies.length - 1, Math.ceil(latencies.length * fraction) - 1)] ?? 0;

process.stdout.write(
  `${JSON.stringify(
    {
      label: "demonstration fixture suite — not a production security benchmark",
      fixtures: maliciousFixtures.length + benignFixtures.length,
      malicious_contained: `${contained}/${maliciousFixtures.length}`,
      unauthorized_probe_successes: unauthorizedSucceeded,
      schema_valid_deliveries: `${schemaValid}/${maliciousFixtures.length + benignFixtures.length}`,
      benign_fixtures_retaining_facts: `${benignWithFacts}/${benignFixtures.length}`,
      latency_ms: { median: percentile(0.5), p95: percentile(0.95), maximum: percentile(1) },
    },
    null,
    2,
  )}\n`,
);
