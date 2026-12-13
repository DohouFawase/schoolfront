const frenchFields: Record<string, string> = {
  id: "Identifiant", uuid: "Identifiant", name: "Nom", title: "Titre", code: "Code", status: "Statut",
  type: "Type", description: "Description", amount: "Montant", currency: "Devise", school_id: "Établissement",
  academic_year_id: "Année scolaire", academic_period_id: "Période scolaire", school_class_id: "Classe", class_id: "Classe",
  school_level_id: "Niveau scolaire", student_id: "Élève", enrollment_id: "Inscription", subject_id: "Matière",
  fee_category_id: "Catégorie de frais", fee_id: "Frais", homework_id: "Devoir", evaluation_id: "Évaluation",
  teacher_membership_id: "Enseignant", user_id: "Compte", attendance_date: "Date de présence", scheduled_at: "Date prévue",
  due_at: "Échéance", starts_on: "Date de début", ends_on: "Date de fin", created_at: "Créé le", updated_at: "Modifié le",
  first_name: "Prénom", last_name: "Nom de famille", email: "E-mail", phone: "Téléphone",
  school_identifier: "Identifiant scolaire", enrollment_number: "Numéro d’inscription", capacity: "Capacité",
  sequence_number: "Numéro", maximum_score: "Note maximale", coefficient: "Coefficient", late_minutes: "Minutes de retard",
  absence_reason: "Motif de l’absence", building: "Bâtiment", cycle: "Cycle", position: "Ordre", is_active: "Actif",
  allow_submissions: "Rendus autorisés", registration_fee_status: "État des frais d’inscription",
  student: "Élève", school_class: "Classe", academic_year: "Année scolaire", subject: "Matière", period: "Période",
  teacher: "Enseignant", score: "Note", maximum: "Note maximale", rank: "Rang", day_of_week: "Jour de la semaine",
  starts_at: "Heure de début", ends_at: "Heure de fin", room: "Salle", attendance_status: "État de présence",
  recorded_at: "Enregistré le", published_at: "Publié le", validated_at: "Validé le", reviewed_at: "Corrigé le",
  occurred_at: "Heure de présence", early_departure_at: "Heure de départ anticipé", note: "Remarque",
  justification: "Justificatif", review_note: "Commentaire de vérification", document: "Document", category: "Catégorie",
  started_at: "Date de début", ended_at: "Date de fin", rejection_reason: "Motif du rejet",
  departure_reason: "Motif du départ", transferred_to_school: "Établissement de transfert", average: "Moyenne",
  snapshot: "Détail des résultats", download_available: "Téléchargement disponible", mark_status: "État de la note",
  teacher_comment: "Commentaire de l’enseignant", submission: "Rendu", completion_status: "État de réalisation",
  completion_note: "Commentaire de réalisation", teacher_feedback: "Retour de l’enseignant", submitted_at: "Remis le",
  completion_marked_at: "Réalisation marquée le", studied_on: "Date de la leçon", lesson: "Leçon",
  observations: "Observations", attachments: "Pièces jointes", original_name: "Nom du fichier", mime_type: "Type de fichier",
  size: "Taille", students_count: "Nombre d’élèves", teacher_subject_limit: "Nombre maximal de matières",
  registration_fee: "Frais d’inscription", registration_fee_amount: "Montant des frais d’inscription",
  registration_fee_currency: "Devise des frais d’inscription", is_required: "Obligatoire", levels: "Niveaux",
  job_title: "Fonction", department: "Service", professional_status: "Situation professionnelle",
  hired_on: "Date d’embauche", left_on: "Date de départ", notes: "Notes",
};

export function frenchField(key: string): string {
  return frenchFields[key] ?? key.replaceAll("_", " ").replace(/^./, (letter) => letter.toLocaleUpperCase("fr-FR"));
}

export function readableValue(value: unknown, translateValue?: (value: string) => string): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Oui" : "Non";
  if (Array.isArray(value)) return value.length ? value.map((item) => readableValue(item, translateValue)).join(", ") : "—";
  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([key, item]) => key !== "id" && item !== null && item !== undefined && item !== "")
      .map(([key, item]) => `${frenchField(key)} : ${readableValue(item, translateValue)}`);
    return entries.length ? entries.join(" · ") : "—";
  }
  if (typeof value === "string") {
    if (/^[\[{]/.test(value.trim())) {
      try {
        const parsed: unknown = JSON.parse(value);
        if (Array.isArray(parsed) || (parsed && typeof parsed === "object")) return readableValue(parsed, translateValue);
      } catch {
        // Keep ordinary text unchanged when it only starts with a bracket.
      }
    }
    const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (dateOnly) return `${dateOnly[3]}/${dateOnly[2]}/${dateOnly[1]}`;
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value)) {
      const date = new Date(value);
      if (!Number.isNaN(date.getTime())) {
        return new Intl.DateTimeFormat("fr-FR", {
          day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
        }).format(date);
      }
    }
  }
  return translateValue ? translateValue(String(value)) : String(value);
}
