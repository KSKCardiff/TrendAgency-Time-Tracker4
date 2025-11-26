import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";

function getTurkeyWeekInfo() {
  const nowUtc = new Date();
  const nowTurkeyMs = nowUtc.getTime() + 3 * 60 * 60 * 1000;
  const nowTurkey = new Date(nowTurkeyMs);
  const day = nowTurkey.getDay();
  const diff = (day + 6) % 7;
  const weekStartTurkey = new Date(nowTurkey);
  weekStartTurkey.setDate(weekStartTurkey.getDate() - diff);
  weekStartTurkey.setHours(0, 0, 0, 0);
  const weekStartUtc = new Date(weekStartTurkey.getTime() - 3 * 60 * 60 * 1000);
  return { weekStartTurkey, weekStartUtc };
}

export async function POST(req: NextRequest) {
  const cookieStore = cookies();
  const userIdRaw = cookieStore.get("userId")?.value;

  if (!userIdRaw) {
    return NextResponse.json({ message: "Not authenticated" }, { status: 401 });
  }

  const userId = Number(userIdRaw);
  if (!userId || Number.isNaN(userId)) {
    return NextResponse.json({ message: "Invalid user" }, { status: 401 });
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !user.active) {
    return NextResponse.json({ message: "User inactive" }, { status: 403 });
  }

  const body = await req.json();
  const entries = body.entries as { projectId: number; hours: number[] }[] | undefined;

  if (!entries || !Array.isArray(entries)) {
    return NextResponse.json({ message: "entries array required" }, { status: 400 });
  }

  const dailyTotals = new Array<number>(7).fill(0);

  for (const e of entries) {
    if (typeof e.projectId !== "number" || !Array.isArray(e.hours) || e.hours.length !== 7) {
      return NextResponse.json(
        { message: "Each entry must have projectId and 7-element hours array" },
        { status: 400 }
      );
    }
    for (let i = 0; i < 7; i++) {
      const h = e.hours[i];
      if (typeof h !== "number" || !Number.isInteger(h) || h < 0) {
        return NextResponse.json(
          { message: "Hours must be non-negative integers" },
          { status: 400 }
        );
      }
      dailyTotals[i] += h;
    }
  }

  if (dailyTotals.some((t) => t > 24)) {
    return NextResponse.json(
      { message: "Daily total hours cannot be more than 24" },
      { status: 400 }
    );
  }

  const { weekStartTurkey } = getTurkeyWeekInfo();

  const dayUtcDates: Date[] = [];
  for (let i = 0; i < 7; i++) {
    const dTurkey = new Date(weekStartTurkey);
    dTurkey.setDate(dTurkey.getDate() + i);
    dTurkey.setHours(0, 0, 0, 0);
    const dUtc = new Date(dTurkey.getTime() - 3 * 60 * 60 * 1000);
    dayUtcDates.push(dUtc);
  }

  for (const e of entries) {
    for (let i = 0; i < 7; i++) {
      const hours = e.hours[i];
      const date = dayUtcDates[i];

      await prisma.dailyHours.upsert({
        where: {
          userId_projectId_date: {
            userId,
            projectId: e.projectId,
            date
          }
        },
        update: { hours },
        create: {
          userId,
          projectId: e.projectId,
          date,
          hours
        }
      });
    }
  }

  return NextResponse.json({ ok: true });
}
