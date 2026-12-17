// Loading and failure states for a page that loads data from the server.
function LoadState({ loading, error, onRetry }) {
  if (error) {
    return (
      <div role="alert" className="banner banner--error">
        <p>{error}</p>
        <button type="button" className="button button--secondary" onClick={onRetry}>Try again</button>
      </div>
    )
  }
  if (loading) return <p role="status" className="loading">Loading…</p>
  return null
}

export default LoadState
