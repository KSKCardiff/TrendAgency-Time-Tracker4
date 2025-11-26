import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import AdminClient from "./AdminClient";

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

export default async function AdminPage() {
  const cookieStore = cookies();
  const userIdRaw = cookieStore.get("userId")?.value;
  if (!userIdRaw) redirect("/login");
  const userId = Number(userIdRaw);
  if (!userId || Number.isNaN(userId)) redirect("/login");

  const user = await prisma.user.findUnique({
    where: { id: userId }
  });

  if (!user || !user.isAdmin || !user.active) {
    redirect("/dashboard");
  }

  const { weekStartUtc, weekEndUtc, weekStartTurkey, weekEndTurkey, daysTurkey } =
    getTurkeyWeekInfo();

  const dailyHours = await prisma.dailyHours.findMany({
    where: {
      date: {
        gte: weekStartUtc,
        lt: weekEndUtc
      }
    },
    include: {
      user: true,
      project: true
    },
    orderBy: [
      { userId: "asc" },
      { projectId: "asc" },
      { date: "asc" }
    ]
  });

  type SummaryRow = {
    userId: number;
    userName: string;
    projectId: number;
    projectName: string;
    hours: number[];
  };

  const summaryMap = new Map<string, SummaryRow>();
  const dayMs = 24 * 60 * 60 * 1000;

  for (const dh of dailyHours) {
    const diffMs = dh.date.getTime() - weekStartUtc.getTime();
    const dayIndex = Math.floor(diffMs / dayMs);
    if (dayIndex < 0 || dayIndex > 6) continue;

    const key = `${dh.userId}-${dh.projectId}`;
    let row = summaryMap.get(key);
    if (!row) {
      row = {
        userId: dh.userId,
        userName: dh.user.name,
        projectId: dh.projectId,
        projectName: dh.project.name,
        hours: new Array<number>(7).fill(0)
      };
      summaryMap.set(key, row);
    }
    row.hours[dayIndex] = dh.hours;
  }

  const summary = Array.from(summaryMap.values());

  const projects = await prisma.project.findMany({
    orderBy: { name: "asc" }
  });

  const users = await prisma.user.findMany({
    orderBy: { name: "asc" }
  });

  return (
    <AdminClient
      summary={summary}
      projects={projects}
      users={users}
      weekStartTurkey={weekStartTurkey.toISOString()}
      weekEndTurkey={weekEndTurkey.toISOString()}
      daysTurkey={daysTurkey.map((d) => d.toISOString())}
    />
  );
}
