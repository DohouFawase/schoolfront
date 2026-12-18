import { Suspense } from "react";
import { notFound } from "next/navigation";
import { WorkspaceResource } from "@/src/modules/Workspace/WorkspaceResource";
import { TimetableWorkspace } from "@/src/modules/Timetables/TimetableWorkspace";
import { AcademicStructureWorkspace } from "@/src/modules/Schools/AcademicStructureWorkspace";
import { TeachingAssignmentsWorkspace } from "@/src/modules/Classes/TeachingAssignmentsWorkspace";
import { ClassCycleSetupWorkspace } from "@/src/modules/Classes/ClassCycleSetupWorkspace";
import { getWorkspaceModule } from "@/src/modules/Workspace/workspace.registry";

export default function WorkspaceModulePage({ params, searchParams }: PageProps<"/dashboard/[module]">) {
  return (
    <Suspense fallback={<main className="p-6 text-sm text-slate-600">Chargement de l’espace…</main>}>
      <ResolvedWorkspaceModulePage params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function ResolvedWorkspaceModulePage({ params, searchParams }: PageProps<"/dashboard/[module]">) {
  void searchParams;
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
