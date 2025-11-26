"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

type UserInfo = {
  id: number;
  name: string;
  isAdmin: boolean;
};

type Entry = {
  projectId: number;
  projectName: string;
  hours: number[]; // length 7, Monday..Sunday
};

function formatTurkeyWeekRange(startIso: string, endIso: string) {
  const start = new Date(startIso);
  const end = new Date(endIso);
  const formatter = new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "2-digit"
  });
  return `${formatter.format(start)} - ${formatter.format(end)}`;
}

function makeDayLabels(daysTurkey: string[]) {
  const formatter = new Intl.DateTimeFormat("tr-TR", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit"
  });
  return daysTurkey.map((iso) => formatter.format(new Date(iso)));
}

export default function DashboardClient({
  user,
  weekStartTurkey,
  weekEndTurkey,
  daysTurkey,
  initialEntries
}: {
  user: UserInfo;
  weekStartTurkey: string;
  weekEndTurkey: string;
  daysTurkey: string[];
  initialEntries: Entry[];
}) {
  const [entries, setEntries] = useState<Entry[]>(initialEntries);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const dayLabels = useMemo(() => makeDayLabels(daysTurkey), [daysTurkey]);

  const dailyTotals = useMemo(() => {
    const totals = new Array<number>(7).fill(0);
    for (const e of entries) {
      for (let i = 0; i < 7; i++) {
        const v = e.hours[i] ?? 0;
        if (Number.isFinite(v)) {
          totals[i] += v;
        }
      }
    }
    return totals;
  }, [entries]);

  const hasInvalid = useMemo(() => {
    for (const e of entries) {
      for (const h of e.hours) {
        if (!Number.isInteger(h) || h < 0) {
          return true;
        }
      }
    }
    if (dailyTotals.some((t) => t > 24)) {
      return true;
    }
    return false;
  }, [entries, dailyTotals]);

  function handleChange(projectId: number, dayIndex: number, value: string) {
    const parsed = parseInt(value, 10);
    const safe = Number.isNaN(parsed) ? 0 : parsed;
    setEntries((prev) =>
      prev.map((e) => {
        if (e.projectId !== projectId) return e;
        const hours = [...e.hours];
        hours[dayIndex] = safe;
        return { ...e, hours };
      })
    );
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch("/api/hours/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entries: entries.map((e) => ({
            projectId: e.projectId,
            hours: e.hours
          }))
        })
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.message || "Could not save hours");
        setSaving(false);
        return;
      }
      setSuccess("Saved successfully");
      setSaving(false);
    } catch (err) {
      console.error(err);
      setError("Unexpected error");
      setSaving(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/logout", { method: "POST" });
    window.location.href = "/login";
  }

  const weekLabel = formatTurkeyWeekRange(weekStartTurkey, weekEndTurkey);

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold">Hello, {user.name}</h1>
          <p className="text-sm text-slate-600">
            Enter how many full hours you worked on each project, for each day of this week.
          </p>
          <p className="text-xs text-slate-500">
            Week (Turkey time): {weekLabel}. Daily total (all projects) cannot be more than 24 hours.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {user.isAdmin && (
            <Link href="/admin" className="chip-link bg-slate-800 text-white">
              Admin view
            </Link>
          )}
          <button
            onClick={handleLogout}
            className="btn-secondary"
          >
            Log out
          </button>
        </div>
      </header>

      <section className="bg-white rounded-xl shadow p-4 space-y-4">
        <h2 className="text-lg font-semibold mb-1">This week&apos;s daily hours</h2>
        <table className="text-sm">
          <thead>
            <tr className="text-left text-slate-500 border-b">
              <th className="py-2 pr-2">Project</th>
              {dayLabels.map((label, i) => (
                <th key={i} className="py-2 px-1 text-center">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.projectId} className="border-b last:border-0">
                <td className="py-2 pr-2">{e.projectName}</td>
                {e.hours.map((h, dayIndex) => (
                  <td key={dayIndex} className="py-2 px-1 text-center">
                    <input
                      type="number"
                      min={0}
                      max={24}
                      step={1}
                      value={Number.isFinite(h) ? h : 0}
                      onChange={(ev) => handleChange(e.projectId, dayIndex, ev.target.value)}
                      style={{ width: "3.5rem", textAlign: "center" }}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t">
              <td className="py-2 pr-2 text-sm text-slate-600">Daily total</td>
              {dailyTotals.map((t, i) => (
                <td
                  key={i}
                  className={`py-2 px-1 text-center text-sm ${
                    t > 24 ? "text-red-600" : "text-slate-700"
                  }`}
                >
                  {t}h
                </td>
              ))}
            </tr>
          </tfoot>
        </table>

        {dailyTotals.some((t) => t > 24) && (
          <p className="text-sm text-red-600">
            One or more days have more than 24 hours in total. Please adjust.
          </p>
        )}
        {hasInvalid && !dailyTotals.some((t) => t > 24) && (
          <p className="text-sm text-red-600">
            Hours must be whole numbers and cannot be negative.
          </p>
        )}

        <div className="flex items-center gap-3">
          <button
            onClick={handleSave}
            disabled={saving || hasInvalid}
            className="btn-primary disabled:opacity-70"
          >
            {saving ? "Saving..." : "Save this week"}
          </button>
          {success && <p className="text-sm text-green-600">{success}</p>}
          {error && <p className="text-sm text-red-600">{error}</p>}
        </div>
      </section>
    </div>
  );
}
