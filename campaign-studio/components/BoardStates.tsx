import type { Failure } from "@/lib/client/api";

export function BoardEmpty() {
  return (
    <div className="empty">
      <div className="empty-frame" aria-hidden="true" />
      <h2>Your campaign will appear here</h2>
      <p>
        Fill in the brief to get one concept, three copy variants, a launch checklist and three
        images. The copy arrives first, and images follow one by one.
      </p>
    </div>
  );
}

export function BoardLoading() {
  return (
    <div className="loading" aria-busy="true">
      <p className="loading-note">Writing the concept, copy and checklist. This can take up to a minute.</p>
      <div aria-hidden="true">
        <span className="bar bar-title" />
        <span className="bar" />
        <span className="bar bar-short" />
        <div className="variants">
          {[0, 1, 2].map((item) => (
            <div key={item}>
              <span className="bar bar-head" />
              <span className="bar" />
              <span className="bar" />
              <span className="bar bar-short" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function BoardError({ failure, onRetry }: { failure: Failure; onRetry: () => void }) {
  return (
    <div className="failure" role="alert">
      <h2>The campaign was not generated</h2>
      <p>{failure.message}</p>
      <p>Your brief is still in the form.</p>
      {failure.retryable && <button type="button" className="secondary" onClick={onRetry}>Try again</button>}
    </div>
  );
}
