export function Skeleton() {
  return (
    <div aria-label="Loading articles">
      {[0, 1, 2].map((k) => (
        <div className="skeleton" key={k} />
      ))}
    </div>
  );
}
