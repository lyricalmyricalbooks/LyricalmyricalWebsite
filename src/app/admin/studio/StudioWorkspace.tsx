import { useCallback, useEffect, useState } from "react";
import { ErrorState, LoadingState } from "../riso/components";
import { openWorkspaceForDesigner, ThemeStoreUnavailableError, type Workspace } from "../themeStore";
import { fetchDesigner } from "./fetchDesigner";
import type { StudioEditor } from "./StudioEditor";

type Props = Parameters<typeof StudioEditor>[0];

/** Loads Studio's private working copy (draft + My themes) and the editor's code, side by side, before opening the editor. */
export function StudioWorkspace(props: Omit<Props, "workspace">) {
  const [opened, setOpened] = useState<{ workspace: Workspace; Editor: typeof StudioEditor } | null>(null);
  const [failed, setFailed] = useState<false | string>(false);
  const load = useCallback(() => {
    setFailed(false);
    Promise.all([openWorkspaceForDesigner(props.settings), fetchDesigner()]).then(([workspace, Editor]) => setOpened({ workspace, Editor })).catch(error => {
      console.error("Could not open the Studio draft:", error);
      setFailed(error instanceof ThemeStoreUnavailableError ? error.message : "Check your connection, then try again.");
    });
  }, [props.settings]);
  useEffect(() => { if (!opened) load(); }, [load, opened]);

  const shell = (child: any) => (
    <div className="rp" data-rp-appearance={props.appearance || "light"} style={{ height: "100%", display: "grid", placeItems: "center" }}>{child}</div>
  );
  if (failed) return shell(<ErrorState title="Couldn't open your design draft" description={`${failed} Nothing was changed.`} onRetry={load} />);
  if (!opened) return shell(<LoadingState label="Opening your design draft…" />);
  const { workspace, Editor } = opened;
  return <Editor {...props} settings={{ ...props.settings, draftDesign: workspace.draft, savedThemes: workspace.savedThemes }} workspace={workspace} />;
}
