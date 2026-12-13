import { notFound } from "next/navigation";
import { WorkspaceResource } from "@/src/modules/Workspace/WorkspaceResource";
import { TimetableWorkspace } from "@/src/modules/Timetables/TimetableWorkspace";
import { AcademicStructureWorkspace } from "@/src/modules/Schools/AcademicStructureWorkspace";
import { TeachingAssignmentsWorkspace } from "@/src/modules/Classes/TeachingAssignmentsWorkspace";
import { ClassCycleSetupWorkspace } from "@/src/modules/Classes/ClassCycleSetupWorkspace";
import { getWorkspaceModule } from "@/src/modules/Workspace/workspace.registry";

export default async function WorkspaceModulePage({ params }: PageProps<"/dashboard/[module]">) {
  const { module: key } = await params;
  const workspace = getWorkspaceModule(key);
  if (!workspace) notFound();
  if (key === "timetables") return <TimetableWorkspace />;
  if (key === "teaching-assignments") return <TeachingAssignmentsWorkspace />;
  if (key === "classes") return <><ClassCycleSetupWorkspace /><WorkspaceResource module={workspace} /></>;
  if (key === "school-levels" || key === "subjects") {
    return <AcademicStructureWorkspace initialTab={key === "subjects" ? "subjects" : "levels"} />;
  }
  return <WorkspaceResource module={workspace} />;
}
