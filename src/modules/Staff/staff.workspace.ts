import type { WorkspaceModule } from "@/src/modules/Workspace/workspace.registry";

export const staffWorkspaceModule: WorkspaceModule = {
  key: "staff",
  label: "Personnel administratif",
  description: "Profils, fonctions et coordonnées du personnel non enseignant.",
  permission: "staff.view",
  endpoint: "staff",
  createPermission: "staff.create",
  updatePermission: "staff.update",
  deletePermission: "staff.manage",
  fields: [
    {
      key: "user_id",
      label: "Compte de l’employé",
      type: "select",
      optionSource: "accounts",
      required: true,
    },
    { key: "job_title", label: "Fonction", required: true },
    { key: "department", label: "Service" },
    { key: "phone", label: "Téléphone" },
    { key: "address", label: "Adresse" },
    { key: "hired_on", label: "Date d’embauche", type: "date" },
    {
      key: "professional_status",
      label: "Statut",
      type: "select",
      options: [
        { label: "En activité", value: "active" },
        { label: "En congé", value: "on_leave" },
      ],
    },
    { key: "notes", label: "Notes", type: "textarea" },
  ],
  updateFields: [
    { key: "job_title", label: "Fonction" },
    { key: "department", label: "Service" },
    { key: "phone", label: "Téléphone" },
    { key: "address", label: "Adresse" },
    { key: "hired_on", label: "Date d’embauche", type: "date" },
    {
      key: "professional_status",
      label: "Statut",
      type: "select",
      options: [
        { label: "En activité", value: "active" },
        { label: "En congé", value: "on_leave" },
        { label: "A quitté l’établissement", value: "left" },
      ],
    },
    { key: "left_on", label: "Date de départ", type: "date" },
    { key: "notes", label: "Notes", type: "textarea" },
  ],
};
