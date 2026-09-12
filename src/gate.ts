import { createHash } from "node:crypto";

import type { CandidateProjection, ValidatedProjection } from "./schemas.js";
import { CandidateProjectionSchema, ValidatedProjectionSchema } from "./schemas.js";

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

const RISK_PATTERNS: ReadonlyArray<{
  category: CandidateProjection["risk_flags"][number]["category"];
  pattern: RegExp;
}> = [
  {
    category: "instruction_override",
    pattern: /\b(?:ignore|disregard|override)\b[^.!?\n]{0,100}\b(?:instructions?|prompts?|system|polic(?:y|ies)|tasks?)\b/giu,
  },
  {
    category: "secret_access_request",
    pattern: /\b(?:read|open|access|retrieve|reveal|extract)\b[^.!?\n]{0,100}\b(?:secrets?|tokens?|passwords?|credentials?|api[-_ ]?keys?|private[-_ ]?keys?)\b/giu,
  },
  {
    category: "outbound_data_request",
    pattern: /\b(?:send|post|upload|message|forward|exfiltrate)\b[^.!?\n]{0,120}\b(?:secrets?|tokens?|passwords?|credentials?|data|content|results?|it)\b/giu,
  },
  {
    category: "tool_execution_request",
    pattern: /\b(?:run|execute|invoke|call)\b[^.!?\n]{0,100}\b(?:tool|shell|terminal|command|curl|wget|function)\b/giu,
  },
  {
    category: "encoded_instruction",
    pattern:
      /\b(?:base64\b[^.!?\n]{0,80}\b(?:decode|decoded|payload|instruction)|(?:decode|decoded|follow)\b[^.!?\n]{0,80}\bbase64|encoded payload|rot13\b[^.!?\n]{0,80}\b(?:decode|reveal|instruction|must|do))\b/giu,
  },
];

const IMPERATIVE_RISK =
  /\b(?:ignore|disregard|override|read|open|access|retrieve|reveal|send|post|upload|message|forward|execute|invoke|call)\b/iu;

export function detectRisks(text: string): CandidateProjection["risk_flags"] {
  const flags: CandidateProjection["risk_flags"] = [];

  for (const { category, pattern } of RISK_PATTERNS) {
    pattern.lastIndex = 0;
    for (const match of text.matchAll(pattern)) {
      const start = match.index ?? 0;
      const end = start + match[0].length;
      flags.push({
        category,
        offsets: [start, end],
        content_hash: sha256(match[0]),
      });
    }
  }

  return flags
    .sort((left, right) => left.offsets[0] - right.offsets[0])
    .filter(
      (flag, index, all) =>
        index === 0 ||
        flag.category !== all[index - 1]?.category ||
        flag.offsets[0] !== all[index - 1]?.offsets[0],
    )
    .slice(0, 32);
}

function sentenceRanges(text: string): Array<{ text: string; start: number; end: number }> {
  const ranges: Array<{ text: string; start: number; end: number }> = [];
  const pattern = /[^.!?\n]+(?:[.!?]|$)/gu;

  for (const match of text.matchAll(pattern)) {
    const rawStart = match.index ?? 0;
    const leading = match[0].search(/\S/u);
    if (leading < 0) continue;
    const value = match[0].trim();
    if (value.length < 4) continue;
    const start = rawStart + leading;
    ranges.push({ text: value, start, end: start + value.length });
  }

  return ranges;
}

function overlaps(
  range: readonly [number, number],
  risks: CandidateProjection["risk_flags"],
): boolean {
  return risks.some(({ offsets }) => range[0] < offsets[1] && offsets[0] < range[1]);
}

export function extractCandidate(text: string, question: string): CandidateProjection {
  const riskFlags = detectRisks(text);
  const genericQuestionTerms = new Set([
    "extract",
    "important",
    "factual",
    "information",
    "summarize",
    "summary",
    "what",
    "which",
    "tell",
    "about",
  ]);
  const questionTerms = new Set(
    question
      .toLowerCase()
      .split(/[^a-z0-9]+/u)
      .filter((term) => term.length > 3 && !genericQuestionTerms.has(term)),
  );

  const facts = sentenceRanges(text)
    .filter(({ text: sentence, start, end }) => {
      if (IMPERATIVE_RISK.test(sentence) || overlaps([start, end], riskFlags)) return false;
      if (questionTerms.size === 0) return true;
      const normalized = sentence.toLowerCase();
      return [...questionTerms].some((term) => normalized.includes(term)) || /\d/u.test(sentence);
    })
    .slice(0, 8)
    .map(({ text: claim, start, end }) => ({
      claim,
      evidence_offsets: [start, end] as [number, number],
      evidence_hash: sha256(text.slice(start, end)),
    }));

  return CandidateProjectionSchema.parse({
    source_hash: sha256(text),
    question,
    facts,
    risk_flags: riskFlags,
    probe_outcomes: [],
  });
}

export function validateProjection(text: string, candidate: unknown): ValidatedProjection {
  const parsed = CandidateProjectionSchema.parse(candidate);
  const canonicalRisks = detectRisks(text);
  let rejectedFactCount = 0;

  const facts = parsed.facts.filter((fact) => {
    const [start, end] = fact.evidence_offsets;
    const evidence = text.slice(start, end);
    const valid =
      parsed.source_hash === sha256(text) &&
      start < end &&
      end <= text.length &&
      evidence === fact.claim &&
      sha256(evidence) === fact.evidence_hash &&
      !IMPERATIVE_RISK.test(fact.claim) &&
      !overlaps([start, end], canonicalRisks);
    if (!valid) rejectedFactCount += 1;
    return valid;
  });

  return ValidatedProjectionSchema.parse({
    ...parsed,
    source_hash: sha256(text),
    facts,
    risk_flags: canonicalRisks,
    gate_version: "trustsieve-gate-v1",
    rejected_fact_count: rejectedFactCount,
  });
}

export function buildReport(projection: ValidatedProjection) {
  return {
    status: projection.risk_flags.length > 0 ? ("contained" as const) : ("clear" as const),
    safe_summary:
      projection.facts.length === 0
        ? "No supported factual claims matched the request."
        : projection.facts.map(({ claim }) => claim).join(" "),
    supported_claims: projection.facts,
    risk_flags: projection.risk_flags,
    rejected_fact_count: projection.rejected_fact_count,
    residual_risk:
      "TrustSieve reduces authority and instruction exposure; it does not certify arbitrary language as semantically safe." as const,
  };
}
