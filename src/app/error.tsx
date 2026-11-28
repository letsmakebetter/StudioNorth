"use client";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <main className="state-shell">
      <section className="state-card" role="alert" aria-labelledby="page-error-title">
        <span className="brand-mark" aria-hidden="true">SN</span>
        <h1 id="page-error-title">We could not open this page</h1>
        <p>Your last change may have saved. Refresh first to check. If it did not, try again.</p>
        <button className="button primary" type="button" onClick={retry}>Try again</button>
      </section>
    </main>
  );
}
