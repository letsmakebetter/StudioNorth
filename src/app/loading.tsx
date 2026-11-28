export default function Loading() {
  return (
    <main className="state-shell" role="status" aria-live="polite">
      <section className="state-card" aria-labelledby="loading-title">
        <span className="loading-spinner" aria-hidden="true" />
        <h1 id="loading-title">Opening Studio North</h1>
        <p>Your workspace is loading.</p>
      </section>
    </main>
  );
}
