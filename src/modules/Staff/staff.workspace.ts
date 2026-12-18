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
    { key: "first_name", label: "Prénom", required: true },
    { key: "last_name", label: "Nom", required: true },
    { key: "email", label: "Adresse e-mail de connexion", type: "email", required: true },
    {
      key: "role",
      label: "Rôle à attribuer",
      type: "select",
      required: true,
      options: [
        { label: "Administrateur de l’établissement", value: "School Admin" },
        { label: "Directeur", value: "Director" },
        { label: "Comptable", value: "Accountant" },
        { label: "Secrétaire", value: "Secretary" },
        { label: "Censeur", value: "Censeur" },
        { label: "Surveillant", value: "Surveillant" },
      ],
    },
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
