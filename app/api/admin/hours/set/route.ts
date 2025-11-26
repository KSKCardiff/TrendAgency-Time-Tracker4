import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cookies } from "next/headers";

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
  const adminIdRaw = cookieStore.get("userId")?.value;
  if (!adminIdRaw) {
    return NextResponse.json({ message: "Not authenticated" }, { status: 401 });
  }
  const adminId = Number(adminIdRaw);
  if (!adminId || Number.isNaN(adminId)) {
    return NextResponse.json({ message: "Invalid user" }, { status: 401 });
  }

  const admin = await prisma.user.findUnique({ where: { id: adminId } });
  if (!admin || !admin.isAdmin || !admin.active) {
    return NextResponse.json({ message: "Not allowed" }, { status: 403 });
  }

  const body = await req.json();
  const { userId, projectId, dayIndex, hours } = body as {
    userId?: number;
    projectId?: number;
    dayIndex?: number;
    hours?: number;
  };

  if (
    !userId ||
    !projectId ||
    typeof dayIndex !== "number" ||
    typeof hours !== "number"
  ) {
    return NextResponse.json({ message: "userId, projectId, dayIndex, hours required" }, { status: 400 });
  }

  if (!Number.isInteger(hours) || hours < 0 || hours > 24) {
    return NextResponse.json({ message: "Hours must be between 0 and 24" }, { status: 400 });
  }

  const { weekStartTurkey, weekStartUtc } = getTurkeyWeekInfo();

  if (dayIndex < 0 || dayIndex > 6) {
    return NextResponse.json({ message: "Invalid day index" }, { status: 400 });
  }

  const dTurkey = new Date(weekStartTurkey);
  dTurkey.setDate(dTurkey.getDate() + dayIndex);
  dTurkey.setHours(0, 0, 0, 0);
  const date = new Date(dTurkey.getTime() - 3 * 60 * 60 * 1000);

  const sameDayRecords = await prisma.dailyHours.findMany({
    where: {
      userId,
      date: {
        gte: weekStartUtc,
        lt: new Date(weekStartUtc.getTime() + 7 * 24 * 60 * 60 * 1000)
      }
    }
  });

  let otherTotal = 0;
  for (const rec of sameDayRecords) {
    const diffMs = rec.date.getTime() - date.getTime();
    const isSameDay = diffMs === 0;
    if (isSameDay) {
      if (rec.projectId === projectId) {
        continue;
      } else {
        otherTotal += rec.hours;
      }
    }
  }

  const newDailyTotal = otherTotal + hours;
  if (newDailyTotal > 24) {
    return NextResponse.json(
      { message: "Daily total hours for this user would be more than 24" },
      { status: 400 }
    );
  }

  await prisma.dailyHours.upsert({
    where: {
      userId_projectId_date: {
        userId,
        projectId,
        date
      }
    },
    update: { hours },
    create: {
      userId,
      projectId,
      date,
      hours
    }
  });

  return NextResponse.json({ ok: true });
}
