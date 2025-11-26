import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import DashboardClient from "./DashboardClient";

function getTurkeyWeekInfo() {
  const nowUtc = new Date();
  const nowTurkeyMs = nowUtc.getTime() + 3 * 60 * 60 * 1000;
  const nowTurkey = new Date(nowTurkeyMs);
  const day = nowTurkey.getDay(); // 0 Sunday - 6 Saturday
  const diff = (day + 6) % 7; // days since Monday
  const weekStartTurkey = new Date(nowTurkey);
  weekStartTurkey.setDate(weekStartTurkey.getDate() - diff);
  weekStartTurkey.setHours(0, 0, 0, 0);
  const weekEndTurkey = new Date(weekStartTurkey);
  weekEndTurkey.setDate(weekEndTurkey.getDate() + 7);
  const weekStartUtc = new Date(weekStartTurkey.getTime() - 3 * 60 * 60 * 1000);
  const weekEndUtc = new Date(weekEndTurkey.getTime() - 3 * 60 * 60 * 1000);

  const daysTurkey: Date[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(weekStartTurkey);
    d.setDate(d.getDate() + i);
    daysTurkey.push(d);
  }

  return { weekStartUtc, weekEndUtc, weekStartTurkey, weekEndTurkey, daysTurkey };
}

export default async function DashboardPage() {
  const cookieStore = cookies();
  const userIdRaw = cookieStore.get("userId")?.value;

  if (!userIdRaw) {
    redirect("/login");
  }

  const userId = Number(userIdRaw);
  if (!userId || Number.isNaN(userId)) {
    redirect("/login");
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      assignments: {
        include: { project: true }
      }
    }
  });

  if (!user || !user.active) {
    redirect("/login");
  }

  const projects = user.assignments
    .map((a) => a.project)
    .filter((p) => p.active);

  const { weekStartUtc, weekEndUtc, weekStartTurkey, weekEndTurkey, daysTurkey } = getTurkeyWeekInfo();

  const dailyHours = await prisma.dailyHours.findMany({
    where: {
      userId: user.id,
      date: {
        gte: weekStartUtc,
        lt: weekEndUtc
      }
    }
  });

  const initialEntries = projects.map((p) => {
    const hoursPerDay = new Array<number>(7).fill(0);
    for (const dh of dailyHours) {
      if (dh.projectId !== p.id) continue;
      const dayIndex = Math.floor(
        (dh.date.getTime() - weekStartUtc.getTime()) / (24 * 60 * 60 * 1000)
      );
      if (dayIndex >= 0 && dayIndex < 7) {
        hoursPerDay[dayIndex] = dh.hours;
      }
    }
    return {
      projectId: p.id,
      projectName: p.name,
      hours: hoursPerDay
    };
  });

  return (
    <DashboardClient
      user={{ id: user.id, name: user.name, isAdmin: user.isAdmin }}
      weekStartTurkey={weekStartTurkey.toISOString()}
      weekEndTurkey={weekEndTurkey.toISOString()}
      daysTurkey={daysTurkey.map((d) => d.toISOString())}
      initialEntries={initialEntries}
    />
  );
}
