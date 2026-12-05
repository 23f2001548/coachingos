// Suspense fallback below the staff layout, so moving between staff pages keeps the sidebar and shows
// this at once while the page's per-request data (session, today's date, records) streams in.
export default function StaffLoading() {
  return (
    <div aria-busy className="flex flex-col gap-8">
      <div className="h-8 w-48 rounded-control bg-raised" />
      <div className="h-40 rounded-card border border-line bg-surface" />
    </div>
  );
}
