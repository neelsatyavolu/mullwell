"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { ConnectNotice } from "@/components/ConnectNotice";
import { NewCram } from "@/components/new/NewCram";
import { NewLearn } from "@/components/new/NewLearn";
import { NewReview } from "@/components/new/NewReview";
import { useLibrary } from "@/lib/client/store";
import type { StudyGoal } from "@/lib/study/types";

// Starting something: one short page for each of the three doors on Today.

const GOALS: { id: StudyGoal; label: string }[] = [
  { id: "learn", label: "Learn" },
  { id: "cram", label: "Cram" },
  { id: "review", label: "Review" },
];

function New() {
  const router = useRouter();
  const search = useSearchParams();
  const goal = GOALS.find((g) => g.id === search.get("goal"))?.id ?? "learn";
  const place = { courseId: search.get("class") ?? "", unitId: search.get("unit") ?? "" };
  // Nothing can be saved until the account's library is here.
  const { ready } = useLibrary();
  const query = (g: StudyGoal) => `/new?goal=${g}${place.courseId ? `&class=${encodeURIComponent(place.courseId)}` : ""}${place.unitId ? `&unit=${encodeURIComponent(place.unitId)}` : ""}`;
  return (
    <main className="page page-narrow stack" style={{ gap: 24 }}>
      <nav className="modes" aria-label="What you want to do">
        {GOALS.map((g) => <Link key={g.id} href={query(g.id)} replace className="mode" aria-current={goal === g.id ? "page" : undefined}>{g.label}</Link>)}
      </nav>
      <ConnectNotice />
      {!ready && <div className="skeleton" style={{ height: 360 }} aria-busy />}
      {ready && goal === "learn" && <NewLearn place={place} onReady={(id) => router.push(`/set/${id}`)} />}
      {ready && goal === "cram" && <NewCram place={place} onReady={(id) => router.push(`/test/${id}`)} />}
      {ready && goal === "review" && <NewReview place={place} onReady={(id) => router.push(`/set/${id}`)} />}
    </main>
  );
}

export default function NewPage() {
  return <Suspense><New /></Suspense>;
}
