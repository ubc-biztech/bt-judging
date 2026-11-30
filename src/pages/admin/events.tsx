import { useState } from "react";
import Layout from "@/components/Layout";
import RoleGate from "@/components/RoleGate";
import EventBrand from "@/components/EventBrand";
import { switchEvent, useEvents } from "@/components/EventProvider";
import { Status, CopyButton } from "@/components/Feedback";
import { bt, errorMessage } from "@/lib/bt";
import {
  EVENT_ID,
  KICKSTART,
  eventKey,
  isKickStart,
  isProductPlus,
  roundLabel,
} from "@/lib/event";
import {
  PRODUCT_PLUS_ID,
  PRODUCT_PLUS_NAME,
  PRODUCT_PLUS_RUBRIC,
  scaleProductRubric,
} from "@/lib/product-plus";
import { PHASE_LABELS } from "@/lib/ux";

export default function Events() {
  return (
    <RoleGate allow={["admin"]}>
      <Layout>
        <Page />
      </Layout>
    </RoleGate>
  );
}
function Page() {
  const { catalog, error: catalogError, refresh } = useEvents();
  const [name, setName] = useState("");
  const [id, setId] = useState("");
  const [year, setYear] = useState(new Date().getFullYear());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [createdKey, setCreatedKey] = useState("");
  const slug = name
    .toLowerCase()
    .replace(/\b\d{4}\b/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const defaultKey = catalog?.defaultEvent
    ? eventKey(catalog.defaultEvent)
    : "";
  const kickStartExists = catalog?.events.some(
    (event) => eventKey(event) === eventKey(KICKSTART),
  );
  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const eventID = id.trim() || slug;
      await bt.judgingPortal.create({ eventID, year, eventName: name.trim() });
      const key = eventKey({ eventID, year });
      // Success reloads into the new event. Keep this key if a later setup step fails.
      setCreatedKey(key);
      if (isProductPlus(eventID)) {
        const scope = bt.judging(eventID, year);
        const {
          updatedAt: _updatedAt,
          me: _me,
          ...doc
        } = await scope.admin.get();
        void _updatedAt;
        void _me;
        await scope.admin.set({
          ...doc,
          settings: {
            ...doc.settings,
            showTeamFeedback: false,
            allowJudgeSeeOthers: false,
          },
          rubric: scaleProductRubric(PRODUCT_PLUS_RUBRIC),
        });
      }
      setName("");
      setId("");
      document
        .querySelectorAll('[data-unsaved="true"]')
        .forEach((el) => el.setAttribute("data-unsaved", "false"));
      switchEvent(key, isKickStart(eventID) ? "/admin/rubric" : "/admin");
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }
  async function makeDefault(eventID: string, year: number) {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await bt.judgingPortal.setDefault({ eventID, year });
      await refresh();
      setNotice("Default event updated. New visitors will see it first.");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="max-w-4xl" data-unsaved={!!name || !!id}>
      <h1 className="text-3xl font-semibold">Events</h1>
      <Status
        error={error || catalogError}
        notice={notice}
        onRetry={catalogError ? refresh : undefined}
      />
      {createdKey && error && (
        <p role="status" className="mt-3 text-sm">
          The event was created, but setup did not finish.{" "}
          <button
            type="button"
            className="underline"
            onClick={() => switchEvent(createdKey, "/admin/rubric")}
          >
            Open its rubric to finish setup
          </button>
          .
        </p>
      )}
      <div className="mt-6 space-y-3">
        {catalog?.events.map((event) => {
          const key = eventKey(event);
          return (
            <div
              key={key}
              className="flex flex-wrap items-center gap-4 rounded-xl border border-white/10 p-4"
            >
              <EventBrand
                name={event.eventName}
                eventID={event.eventID}
                imageUrl={event.imageUrl}
                className="h-12 w-16"
              />
              <div className="min-w-0 flex-1">
                <h2 className="font-semibold">{event.eventName}</h2>
                <p className="text-sm text-slate-400">
                  {event.phase === "prelim"
                    ? `${roundLabel("prelim", event.eventID)} judging`
                    : PHASE_LABELS[event.phase]}
                  {key === defaultKey ? " · Default event" : ""}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className="ux-primary"
                  disabled={busy}
                  onClick={() => switchEvent(key, "/admin")}
                >
                  {key === EVENT_ID ? "Manage event" : "Open event"}
                </button>
                {key !== defaultKey && (
                  <button
                    type="button"
                    className="ux-secondary"
                    disabled={busy}
                    onClick={() => void makeDefault(event.eventID, event.year)}
                  >
                    Make default
                  </button>
                )}
                <CopyButton
                  label="Copy sign-in link"
                  value={
                    typeof window === "undefined"
                      ? ""
                      : `${window.location.origin}/auth?event=${encodeURIComponent(key)}`
                  }
                />
              </div>
            </div>
          );
        })}
        {catalog && !catalog.events.length && (
          <p className="text-sm text-slate-400">
            No events yet.
          </p>
        )}
      </div>
      <form
        aria-label="Create event"
        onSubmit={create}
        className="mt-8 rounded-xl border border-white/10 p-5"
      >
        <h2 className="text-xl font-semibold">Create event</h2>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            className="ux-secondary"
            disabled={busy || !!createdKey}
            onClick={() => {
              setName(PRODUCT_PLUS_NAME);
              setId(PRODUCT_PLUS_ID);
              setYear(2026);
            }}
          >
            Use Product+ 2026 preset
          </button>
          <button
            type="button"
            className="ux-secondary"
            disabled={busy || !!createdKey || kickStartExists}
            onClick={() => {
              setName(KICKSTART.eventName);
              setId(KICKSTART.eventID);
              setYear(KICKSTART.year);
            }}
          >
            Use KickStart 2026 preset
          </button>
        </div>
        <fieldset disabled={busy} className="mt-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
            <label className="ux-label">
              Event name
              <input
                className="ux-input"
                required
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Product+ 2026"
              />
            </label>
            <label className="ux-label">
              Year
              <input
                className="ux-input"
                type="number"
                min={2000}
                max={2100}
                required
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
              />
            </label>
          </div>
          <label className="ux-label">
            Event ID
            <input
              className="ux-input"
              required
              maxLength={80}
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              aria-label="Event ID"
              aria-describedby="event-id-hint"
              value={id || slug}
              onChange={(e) => setId(e.target.value.toLowerCase())}
              placeholder="product-plus"
            />
            <span
              id="event-id-hint"
              className="text-xs font-normal text-slate-400"
            >
              Used in the URL, without the year.
            </span>
          </label>
          {isProductPlus(id || slug) && (
            <p className="text-sm text-[var(--ink-3)]">
              Product+ branding and /10 rubrics with equal weights.
              Feedback and results start private.
            </p>
          )}
          <button className="ux-primary" type="submit" disabled={!!createdKey}>
            {busy ? "Please wait…" : "Create event"}
          </button>
        </fieldset>
      </form>
    </div>
  );
}
