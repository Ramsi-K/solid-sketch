/** Says what is loading, or what failed, and which example is still on screen. Announced to screen readers. */
export function LoadStatus({ requested, shown, loading, error }: { requested: string; shown: string | null; loading: boolean; error: string | null }) {
  if (error) {
    return (
      <p className="warn" role="alert">
        Could not load {requested.toLowerCase()}. {shown ? `Still showing ${shown.toLowerCase()}.` : ''} Pick it again to retry.
      </p>
    );
  }
  if (loading) {
    return (
      <p className="note" role="status">
        Loading {requested.toLowerCase()}.{shown ? ` Showing ${shown.toLowerCase()} until it is ready.` : ''}
      </p>
    );
  }
  return null;
}
