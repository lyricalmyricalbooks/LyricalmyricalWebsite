// The page editor draws the live site beside its tools, and there is no site here.
export function StudioWorkspace({ onExit }) {
  return (
    <div className="practice-studio">
      <h1>The page editor isn't in this practice copy</h1>
      <p>It draws your real site while you change it, so it only works in the real admin. Everything else here can be tried.</p>
      <button type="button" onClick={onExit}>Back</button>
    </div>
  );
}
/** Nothing to fetch ahead. */
export const fetchDesigner = async () => StudioWorkspace, fetchDesignerSoon = () => {};
