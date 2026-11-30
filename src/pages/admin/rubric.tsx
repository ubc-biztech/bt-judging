"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Layout from "@/components/Layout";
import RoleGate from "@/components/RoleGate";
import { Status } from "@/components/Feedback";
import { JUDGING_ROUNDS, type JudgingRound, normalizeRubric, rubricForRound, roundScoringLocked, rubricTotalMax } from "@/lib/judging";
import { isKickStart, isProductPlus, roundLabel } from "@/lib/event";
import {
  PRODUCT_PLUS_RUBRIC,
  scaleProductRubric,
} from "@/lib/product-plus";
import { scoringGuide } from "@/lib/scoring-guide";
import ScoringGuide from "@/components/ScoringGuide";
import type { Rubric } from "@ubc-biztech/sdk";
import {
  loadEvent,
  setRubric as saveRubric,
  listReviews,
  errorMessage,
} from "@/lib/bt";

function initialRubric(round: JudgingRound): Rubric {
  if (isProductPlus()) {
    return scaleProductRubric({
      ...PRODUCT_PLUS_RUBRIC,
      name: `Product+ · ${roundLabel(round)}`,
    });
  }
  if (isKickStart()) {
    return {
      name: `KickStart · ${roundLabel(round)}`,
      scaleMax: 1,
      scoreMode: "points",
      criteria: [],
    };
  }
  return normalizeRubric(null);
}

export default function RubricPage() {
  return (
    <RoleGate allow={["admin"]}>
      <Layout>
        <Page />
      </Layout>
    </RoleGate>
  );
}
function Page() {
  const [round, setRound] = useState<JudgingRound>("prelim");
  const [drafts, setDrafts] = useState<Partial<Record<JudgingRound, Rubric>>>({});
  const [saved, setSaved] = useState<Record<JudgingRound, string>>({ prelim: "", finals: "" });
  const rubric = drafts[round];
  const setRubric = (r: Rubric) => setDrafts((d) => ({ ...d, [round]: r }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const product = isProductPlus();
  const [locks, setLocks] = useState<Record<JudgingRound, boolean>>({ prelim: false, finals: false });
  const [supported, setSupported] = useState(false);
  const scoringLocked = locks[round];
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const focusNew = useRef(false);
  useEffect(() => {
    if (focusNew.current) {
      inputs.current[(rubric?.criteria.length ?? 1) - 1]?.focus();
      focusNew.current = false;
    }
  }, [rubric?.criteria.length]);
  const load = useCallback(async () => {
    setError("");
    try {
      const [doc, reviews] = await Promise.all([
        loadEvent(),
        listReviews(),
      ]);
      const nextDrafts: Partial<Record<JudgingRound, Rubric>> = {};
      const nextSaved = { prelim: "", finals: "" };
      const nextLocks = { prelim: false, finals: false };
      for (const r of JUDGING_ROUNDS) {
        const existing = rubricForRound(doc, r);
        const draft = existing ?? initialRubric(r);
        nextDrafts[r] = draft;
        nextSaved[r] = existing || isKickStart() ? JSON.stringify(draft) : "";
        nextLocks[r] = roundScoringLocked(doc?.settings.phase ?? "submission", reviews, r);
      }
      setSupported(doc?.roundRubrics !== undefined);
      setLocks(nextLocks);
      setDrafts(nextDrafts);
      setSaved(nextSaved);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  const isDirty = (r: JudgingRound) => !!drafts[r] && JSON.stringify(drafts[r]) !== saved[r];
  const dirty = isDirty(round);
  async function save() {
    if (!rubric || busy) return;
    setNotice("");
    setError("");
    if (
      !rubric.name.trim() ||
      !rubric.criteria.length ||
      rubric.criteria.some((c) => !c.label.trim())
    ) {
      setError("Name the rubric and include at least one named criterion.");
      return;
    }
    if (
      product &&
      rubric.criteria.some(
        (c) => scoringGuide(c.description).bands.length !== 4,
      )
    ) {
      setError(
        "Include a guide for all four bands on each criterion: 1–3, 4–6, 7–8, and 9–10.",
      );
      return;
    }
    setBusy(true);
    try {
      const d = await saveRubric(
        round,
        product && !scoringLocked ? scaleProductRubric(rubric) : rubric,
      );
      const r = rubricForRound(d, round)!;
      setRubric(r);
      setSaved((s) => ({ ...s, [round]: JSON.stringify(r) }));
      setNotice(`${roundLabel(round)} rubric saved.`);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  if (!rubric) return <Status loading={!error} error={error} onRetry={load} />;
  const update = (i: number, patch: Partial<Rubric["criteria"][number]>) =>
    setRubric({
      ...rubric,
      criteria: rubric.criteria.map((c, n) =>
        n === i ? { ...c, ...patch } : c,
      ),
    });
  return (
    <form
      data-unsaved={JUDGING_ROUNDS.some(isDirty)}
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
      className="max-w-4xl space-y-5"
    >
      <h1 className="text-3xl font-semibold">Rubric</h1>
      <div role="group" aria-label="Rubric round" className="flex gap-1 border-b border-[var(--line)] pb-2">
        {JUDGING_ROUNDS.map((r) => (
          <button key={r} type="button" className="ux-tab" aria-pressed={round === r} disabled={busy}
            onClick={() => { setRound(r); setNotice(""); setError(""); }}>
            {roundLabel(r)}{isDirty(r) && <span aria-label="unsaved changes"> •</span>}
          </button>
        ))}
      </div>
      {!supported && <Status error="Round rubrics need the backend update before they can be saved." />}
      <p className="text-sm text-[var(--ink-3)]">
        {isKickStart() && !rubric.criteria.length ? (
          "Add the official KickStart criteria and point values for this round."
        ) : (
          <>
            {rubric.criteria.length} criteria ·{" "}
            {product
              ? "Each out of 10 · Weighted total out of 100"
              : `${rubricTotalMax(rubric)} points total`}
          </>
        )}
      </p>
      {scoringLocked && (
        <p role="status" className="text-sm text-[var(--ink-3)]">
          Scoring is locked. Guidance remains editable.
        </p>
      )}
      <fieldset disabled={busy || !supported} className="space-y-5">
        <label className="ux-label">
          Rubric name
          <input
            className="ux-input"
            required
            value={rubric.name}
            onChange={(e) => setRubric({ ...rubric, name: e.target.value })}
          />
        </label>
        {rubric.criteria.map((c, i) => (
          <section
            key={c.id}
            className="border-t border-[var(--line)] pt-6 space-y-4"
          >
            <div className="grid items-start gap-3 sm:grid-cols-[minmax(0,1fr)_8rem]">
              <label className="ux-label">
                Criterion {i + 1}
                <input
                  className="ux-input"
                  required
                  ref={(el) => {
                    inputs.current[i] = el;
                  }}
                  value={c.label}
                  disabled={scoringLocked}
                  onChange={(e) => update(i, { label: e.target.value })}
                />
              </label>
              <label className="ux-label">
                Maximum score
                <input
                  className="ux-input"
                  required
                  type="number"
                  min={1}
                  step={1}
                  value={c.maxScore ?? rubric.scaleMax}
                  readOnly={product}
                  disabled={scoringLocked}
                  onChange={(e) =>
                    update(i, { maxScore: Number(e.target.value) })
                  }
                />
              </label>
            </div>
            <label className="ux-label">
              Scoring guide
              <textarea
                className="ux-input"
                rows={product ? 9 : 3}
                value={c.description ?? ""}
                onChange={(e) => update(i, { description: e.target.value })}
              />
            </label>
            {product && (
              <details>
                <summary className="text-sm underline">
                  Preview judge guidance
                </summary>
                <div className="mt-4">
                  <ScoringGuide description={c.description} />
                </div>
              </details>
            )}
            {rubric.scoreMode === "weighted" && (
              <label className="ux-label sm:max-w-60">
                <span className="flex flex-wrap items-baseline gap-x-2">
                  Relative weight
                  {product && (
                    <span className="text-xs text-[var(--ink-3)]">
                      {(
                        (c.weight /
                          rubric.criteria.reduce(
                            (n, item) => n + item.weight,
                            0,
                          )) *
                        100
                      ).toFixed(1)}
                      % of total
                    </span>
                  )}
                </span>
                <input
                  className="ux-input"
                  type="number"
                  min={0.01}
                  step="any"
                  disabled={scoringLocked}
                  required
                  value={Number(c.weight.toPrecision(6))}
                  onChange={(e) =>
                    update(i, { weight: Number(e.target.value) })
                  }
                />
              </label>
            )}
            <button
              type="button"
              disabled={scoringLocked}
              className="text-sm text-rose-300 disabled:cursor-not-allowed disabled:opacity-40"
              onClick={() => {
                if (confirm(`Remove “${c.label}” from the rubric?`))
                  setRubric({
                    ...rubric,
                    criteria: rubric.criteria.filter((_, n) => n !== i),
                  });
              }}
            >
              Remove criterion
            </button>
          </section>
        ))}
        <button
          type="button"
          className="ux-secondary"
          disabled={scoringLocked}
          onClick={() => {
            focusNew.current = true;
            setRubric({
              ...rubric,
              criteria: [
                ...rubric.criteria,
                {
                  id: crypto.randomUUID().slice(0, 8),
                  label: "",
                  description: "",
                  weight: 1,
                  maxScore: rubric.scaleMax,
                },
              ],
            });
          }}
        >
          Add criterion
        </button>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="ux-primary" disabled={!dirty}>
            {busy ? "Saving…" : `Save ${roundLabel(round).toLowerCase()} rubric`}
          </button>
          {dirty && (
            <>
              <span className="text-sm text-amber-300">Unsaved changes</span>
              <button
                type="button"
                className="ux-secondary"
                onClick={() => {
                  if (confirm(`Discard ${roundLabel(round).toLowerCase()} changes?`)) {
                    if (saved[round]) setRubric(JSON.parse(saved[round]));
                    else setRubric(initialRubric(round));
                  }
                }}
              >
                Discard
              </button>
            </>
          )}
        </div>
      </fieldset>
      <Status error={error} notice={!dirty ? notice : ""} />
    </form>
  );
}
