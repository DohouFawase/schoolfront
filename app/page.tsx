import { StudentEnrollmentWizard } from "@/src/modules/Enrollments/StudentEnrollmentWizard";

export default async function Home({ searchParams }: PageProps<"/">) {
  const query = await searchParams;
  const schoolSlug = typeof query.ecole === "string" ? query.ecole : "";

  return <StudentEnrollmentWizard schoolSlug={schoolSlug} />;
}
