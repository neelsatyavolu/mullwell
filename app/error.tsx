"use client";
import Link from "next/link";
import { Frog } from "@/components/Frog";
import { useEffect } from "react";

// Any page that fails to render. Study data lives in IndexedDB and the
// account, so nothing is lost by trying again.

export default function PageError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error("[page]", error);
  }, [error]);

  return (
    <main className="page page-narrow">
      <div className="card step-intro" role="alert">
        <Frog mood="oops" size={130} />
        <h1 className="step-title">Something went wrong</h1>
        <p className="muted">Your study data is safe on this device.</p>
        <div className="row" style={{ justifyContent: "center" }}>
          <button className="btn btn-primary" onClick={() => retry()}>Try again</button>
          <Link href="/" className="btn">Back to Today</Link>
        </div>
      </div>
    </main>
  );
}
