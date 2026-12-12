export type WorkspaceField = {
  key: string;
  label: string;
  type?:
    | "text"
    | "email"
    | "number"
    | "date"
    | "datetime-local"
    | "textarea"
    | "json"
    | "select"
    | "checkbox";
  required?: boolean;
  options?: { label: string; value: string }[];
  optionSource?: "students" | "academic-years" | "school-classes" | "school-levels" | "rooms" | "subjects" | "enrollments" | "fee-categories" | "memberships" | "accounts" | "periods" | "exams" | "fees" | "homework";
  dependsOn?: string;
  hint?: string;
};

export type WorkspaceModule = {
  key: string;
  label: string;
  description: string;
  permission: string;
  endpoint: string;
  query?: "academic-year";
  createPermission?: string;
  updatePermission?: string;
  deletePermission?: string;
  fields?: WorkspaceField[];
  updateFields?: WorkspaceField[];
};

const genderOptions = [
  { label: "Féminin", value: "female" },
  { label: "Masculin", value: "male" },
  { label: "Autre", value: "other" },
  { label: "Non renseigné", value: "undisclosed" },
];

export const workspaceModules: WorkspaceModule[] = [
  {
    key: "academic-years",
    label: "Années scolaires",
    description: "Calendrier annuel de l’établissement.",
    permission: "academics.years.view",
    endpoint: "academic-years",
    createPermission: "academics.years.create",
    updatePermission: "academics.years.update",
    deletePermission: "academics.years.close",
    fields: [
      { key: "name", label: "Nom de l’année", required: true },
      {
        key: "starts_on",
        label: "Date de début",
        type: "date",
        required: true,
      },
      { key: "ends_on", label: "Date de fin", type: "date", required: true },
      {
        key: "status",
        label: "Statut initial",
        type: "select",
        options: [
          { label: "Planifiée", value: "planned" },
          { label: "Active", value: "active" },
        ],
      },
    ],
    updateFields: [
      { key: "name", label: "Nom" },
      { key: "starts_on", label: "Début", type: "date" },
      { key: "ends_on", label: "Fin", type: "date" },
    ],
  },
  {
    key: "students",
    label: "Élèves",
    description: "Dossiers et comptes élèves de l’établissement.",
    permission: "students.view",
    endpoint: "students",
    createPermission: "students.manage",
    updatePermission: "students.manage",
    deletePermission: "students.manage",
    fields: [
      { key: "first_name", label: "Prénom", required: true },
      { key: "last_name", label: "Nom", required: true },
      {
        key: "email",
        label: "E-mail de connexion",
        type: "email",
        required: true,
      },
      { key: "student_identifier", label: "Identifiant scolaire" },
      { key: "date_of_birth", label: "Date de naissance", type: "date" },
      { key: "gender", label: "Genre", type: "select", options: genderOptions },
    ],
    updateFields: [
      { key: "first_name", label: "Prénom" },
      { key: "last_name", label: "Nom" },
      { key: "date_of_birth", label: "Date de naissance", type: "date" },
      { key: "gender", label: "Genre", type: "select", options: genderOptions },
      { key: "birth_place", label: "Lieu de naissance" },
    ],
  },
  {
    key: "enrollments",
    label: "Inscriptions",
    description: "Inscriptions, validations et affectations scolaires.",
    permission: "enrollments.view",
    endpoint: "enrollments",
    createPermission: "enrollments.manage",
    updatePermission: "enrollments.manage",
    fields: [
      { key: "student_id", label: "Élève à inscrire", type: "select", optionSource: "students", required: true },
      {
        key: "academic_year_id",
        label: "Année scolaire",
        type: "select",
        optionSource: "academic-years",
        required: true,
      },
      { key: "school_class_id", label: "Classe (facultatif)", type: "select", optionSource: "school-classes", dependsOn: "academic_year_id" },
      { key: "student_identifier", label: "Identifiant scolaire" },
      {
        key: "registration_fee_amount",
        label: "Frais d’inscription",
        type: "number",
      },
    ],
    updateFields: [
      { key: "school_class_id", label: "Classe", type: "select", optionSource: "school-classes", dependsOn: "academic_year_id" },
      { key: "status", label: "Statut" },
      { key: "registration_fee_status", label: "État des frais" },
    ],
  },
  {
    key: "teachers",
    label: "Enseignants",
    description: "Profils, affectations et disponibilités des enseignants.",
    permission: "teachers.view",
    endpoint: "teachers",
    createPermission: "teachers.manage",
    updatePermission: "teachers.manage",
    deletePermission: "teachers.manage",
    fields: [
      { key: "user_id", label: "Compte enseignant existant", type: "select", optionSource: "accounts", required: true, hint: "Sélectionnez le compte existant de cet enseignant." },
      { key: "phone", label: "Téléphone" },
      { key: "address", label: "Adresse" },
      {
        key: "qualifications",
        label: "Qualifications (JSON)",
        type: "json",
        hint: 'Exemple : ["Licence"]',
      },
      {
        key: "specialties",
        label: "Spécialités (JSON)",
        type: "json",
        hint: 'Exemple : ["Mathématiques"]',
      },
    ],
    updateFields: [
      { key: "phone", label: "Téléphone" },
      { key: "address", label: "Adresse" },
      { key: "professional_status", label: "Statut professionnel" },
    ],
  },
  {
    key: "parents",
    label: "Parents",
    description: "Comptes parents associés aux élèves.",
    permission: "parents.view",
    endpoint: "parents",
    createPermission: "parents.manage",
    updatePermission: "parents.manage",
    deletePermission: "parents.manage",
    fields: [
      { key: "user_id", label: "Compte parent existant", type: "select", optionSource: "accounts", required: true, hint: "Sélectionnez le compte existant du parent." },
      { key: "phone", label: "Téléphone" },
      { key: "address", label: "Adresse" },
      { key: "profession", label: "Profession" },
    ],
    updateFields: [
      { key: "name", label: "Nom" },
      { key: "email", label: "E-mail", type: "email" },
      { key: "phone", label: "Téléphone" },
      { key: "address", label: "Adresse" },
      { key: "profession", label: "Profession" },
    ],
  },
  {
    key: "classes",
    label: "Classes",
    description: "Classes, effectifs et responsables pédagogiques.",
    permission: "classes.view",
    endpoint: "classes",
    query: "academic-year",
    createPermission: "classes.manage",
    updatePermission: "classes.manage",
    deletePermission: "classes.manage",
    fields: [
      {
        key: "academic_year_id",
        label: "Année scolaire",
        type: "select",
        optionSource: "academic-years",
        required: true,
      },
      { key: "school_level_id", label: "Niveau scolaire", type: "select", optionSource: "school-levels", required: true },
      { key: "name", label: "Nom de la classe", required: true },
      { key: "capacity", label: "Capacité", type: "number" },
      { key: "teacher_membership_id", label: "Enseignant responsable", type: "select", optionSource: "memberships" },
      { key: "room_id", label: "Salle", type: "select", optionSource: "rooms" },
    ],
    updateFields: [
      { key: "school_level_id", label: "Niveau scolaire", type: "select", optionSource: "school-levels" },
      { key: "name", label: "Nom" },
      { key: "capacity", label: "Capacité", type: "number" },
      { key: "teacher_membership_id", label: "Enseignant responsable", type: "select", optionSource: "memberships" },
      { key: "room_id", label: "Salle", type: "select", optionSource: "rooms" },
    ],
  },
  {
    key: "subjects",
    label: "Matières",
    description: "Catalogue des matières et coefficients par niveau.",
    permission: "subjects.view",
    endpoint: "subjects",
    createPermission: "subjects.manage",
    updatePermission: "subjects.manage",
    deletePermission: "subjects.manage",
    fields: [
      { key: "name", label: "Nom", required: true },
      { key: "code", label: "Code", required: true },
      { key: "description", label: "Description", type: "textarea" },
    ],
    updateFields: [
      { key: "name", label: "Nom" },
      { key: "code", label: "Code" },
      { key: "description", label: "Description", type: "textarea" },
    ],
  },
  {
    key: "attendance",
    label: "Présences",
    description: "Absences, retards et justificatifs.",
    permission: "attendance.view",
    endpoint: "attendances",
    createPermission: "attendance.record",
    updatePermission: "attendance.update",
    fields: [
      { key: "enrollment_id", label: "Inscription de l’élève", type: "select", optionSource: "enrollments", required: true },
      { key: "attendance_date", label: "Date", type: "date", required: true },
      {
        key: "status",
        label: "Statut",
        type: "select",
        required: true,
        options: ["present", "absent", "late"].map((value) => ({
          label: value,
          value,
        })),
      },
      { key: "late_minutes", label: "Minutes de retard", type: "number" },
      { key: "absence_reason", label: "Motif d’absence", type: "textarea" },
    ],
    updateFields: [
      {
        key: "status",
        label: "Statut",
        type: "select",
        options: ["present", "absent", "late"].map((value) => ({
          label: value,
          value,
        })),
      },
      { key: "late_minutes", label: "Minutes de retard", type: "number" },
      { key: "absence_reason", label: "Motif", type: "textarea" },
    ],
  },
  {
    key: "fees",
    label: "Frais scolaires",
    description: "Catégories, échéances et montants dus.",
    permission: "finance.fees.view",
    endpoint: "fees",
    createPermission: "finance.fees.create",
    updatePermission: "finance.fees.update",
    deletePermission: "finance.fees.delete",
    fields: [
      { key: "name", label: "Nom du frais", required: true },
      {
        key: "type",
        label: "Type",
        type: "select",
        required: true,
        options: ["registration", "tuition", "other"].map((value) => ({
          label: value,
          value,
        })),
      },
      { key: "amount", label: "Montant", type: "number", required: true },
      { key: "currency", label: "Devise", hint: "Exemple : XOF" },
      { key: "due_at", label: "Échéance", type: "date" },
      { key: "academic_year_id", label: "Année scolaire", type: "select", optionSource: "academic-years" },
      { key: "school_class_id", label: "Classe concernée", type: "select", optionSource: "school-classes", dependsOn: "academic_year_id" },
      { key: "fee_category_id", label: "Catégorie de frais", type: "select", optionSource: "fee-categories" },
    ],
    updateFields: [
      { key: "name", label: "Nom" },
      { key: "type", label: "Type" },
      { key: "amount", label: "Montant", type: "number" },
      { key: "currency", label: "Devise" },
      { key: "due_at", label: "Échéance", type: "date" },
      { key: "is_active", label: "Actif", type: "checkbox" },
    ],
  },
  {
    key: "payments",
    label: "Paiements",
    description: "Paiements et affectations aux frais.",
    permission: "finance.payments.view",
    endpoint: "payments",
  },
  {
    key: "homework",
    label: "Devoirs",
    description: "Devoirs, rendus élèves et journal de classe.",
    permission: "homework.view",
    endpoint: "homework",
    createPermission: "homework.create",
    updatePermission: "homework.update",
    deletePermission: "homework.delete",
    fields: [
      { key: "school_class_id", label: "Classe concernée", type: "select", optionSource: "school-classes", required: true },
      { key: "subject_id", label: "Matière", type: "select", optionSource: "subjects", required: true },
      { key: "title", label: "Titre", required: true },
      {
        key: "instructions",
        label: "Consignes",
        type: "textarea",
        required: true,
      },
      { key: "due_at", label: "Échéance", type: "datetime-local" },
      {
        key: "allow_submissions",
        label: "Autoriser les rendus",
        type: "checkbox",
      },
      {
        key: "status",
        label: "Statut",
        type: "select",
        options: [
          { label: "Brouillon", value: "draft" },
          { label: "Publié", value: "published" },
        ],
      },
    ],
    updateFields: [
      { key: "title", label: "Titre" },
      { key: "instructions", label: "Consignes", type: "textarea" },
      { key: "due_at", label: "Échéance", type: "datetime-local" },
      {
        key: "allow_submissions",
        label: "Autoriser les rendus",
        type: "checkbox",
      },
      { key: "status", label: "Statut" },
    ],
  },
  {
    key: "documents",
    label: "Documents",
    description: "Documents administratifs et accès aux portails.",
    permission: "documents.view",
    endpoint: "documents",
  },
  {
    key: "notifications",
    label: "Annonces",
    description: "Messages publiés aux utilisateurs de l’établissement.",
    permission: "notifications.view",
    endpoint: "announcements",
    createPermission: "notifications.manage",
    fields: [
      { key: "title", label: "Titre", required: true },
      { key: "body", label: "Message", type: "textarea", required: true },
      {
        key: "audience",
        label: "Public",
        type: "select",
        options: ["all", "parents", "students", "staff"].map((value) => ({
          label: value,
          value,
        })),
      },
    ],
  },
  {
    key: "school-levels",
    label: "Niveaux scolaires",
    description: "Niveaux et cycles de l’établissement.",
    permission: "schools.view",
    endpoint: "levels",
    createPermission: "schools.update",
    updatePermission: "schools.update",
    deletePermission: "schools.update",
    fields: [
      { key: "cycle", label: "Cycle", required: true },
      { key: "name", label: "Nom du niveau", required: true },
      { key: "code", label: "Code" },
      { key: "position", label: "Ordre d’affichage", type: "number" },
    ],
    updateFields: [
      { key: "name", label: "Nom" },
      { key: "code", label: "Code" },
      { key: "cycle", label: "Cycle" },
      { key: "position", label: "Ordre", type: "number" },
      { key: "is_active", label: "Actif", type: "checkbox" },
    ],
  },
  {
    key: "fee-categories",
    label: "Catégories de frais",
    description: "Classement des frais définis par l’établissement.",
    permission: "finance.fees.view",
    endpoint: "fee-categories",
    createPermission: "finance.fees.manage",
    fields: [
      { key: "name", label: "Nom de la catégorie", required: true },
      { key: "description", label: "Description", type: "textarea" },
    ],
  },
  {
    key: "finance-report",
    label: "Rapport financier",
    description: "Synthèse des paiements de l’établissement.",
    permission: "finance.reports.view",
    endpoint: "finance-report",
  },
  {
    key: "attendance-report",
    label: "Rapport des présences",
    description: "Synthèse des absences et retards.",
    permission: "reports.attendance.view",
    endpoint: "attendances/report",
  },
  {
    key: "inbox",
    label: "Notifications",
    description: "Notifications reçues dans l’espace de l’établissement.",
    permission: "notifications.view",
    endpoint: "notifications",
  },
];

export function getWorkspaceModule(key: string): WorkspaceModule | undefined {
  return workspaceModules.find((item) => item.key === key);
}
