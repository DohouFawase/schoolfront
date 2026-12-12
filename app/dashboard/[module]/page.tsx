import { notFound } from "next/navigation";
import { WorkspaceResource } from "@/src/modules/Workspace/WorkspaceResource";
import { getWorkspaceModule } from "@/src/modules/Workspace/workspace.registry";

export default async function WorkspaceModulePage({ params }: PageProps<"/dashboard/[module]">) {
  const { module: key } = await params;
  const workspace = getWorkspaceModule(key);
  if (!workspace) notFound();
  return <WorkspaceResource module={workspace} />;
}
