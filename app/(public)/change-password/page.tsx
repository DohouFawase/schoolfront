import { AuthForm } from "@/src/components/forms/auth-form";

export default function ChangePasswordPage() {
  return <AuthForm
    action="password"
    title="Choisir un nouveau mot de passe"
    description="Pour protéger votre compte, remplacez le mot de passe temporaire avant de continuer."
    submitLabel="Enregistrer le nouveau mot de passe"
    fields={[
      { name: "current_password", label: "Mot de passe actuel", type: "password" },
      { name: "password", label: "Nouveau mot de passe", type: "password" },
      { name: "password_confirmation", label: "Confirmer le mot de passe", type: "password" },
    ]}
  />;
}
