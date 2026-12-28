import Link from "next/link";
import { Frog } from "@/components/Frog";

export default function NotFound() {
  return (
    <main className="page page-narrow">
      <div className="card step-intro">
        <Frog mood="think" size={130} />
        <h1 className="step-title">Nothing down here</h1>
        <p className="muted">This page isn&apos;t here. It may have moved.</p>
        <Link href="/" className="btn btn-primary">Back to Today</Link>
      </div>
    </main>
  );
}
