export default function Loading() {
  return (
    <div className="flex min-h-[60dvh] items-center justify-center">
      <div
        role="status"
        aria-label="Caricamento"
        className="h-9 w-9 animate-spin rounded-full border-2 border-snow/15 border-t-volt"
      />
    </div>
  );
}
