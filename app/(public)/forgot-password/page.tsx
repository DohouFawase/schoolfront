import { AuthForm } from "@/src/components/forms/auth-form";

export default function ForgotPasswordPage() {
  return (
    <AuthForm
      action="forgot"
      title="Mot de passe oublié ?"
      description="Indiquez l’adresse e-mail associée à votre compte. Nous vous enverrons un lien pour choisir un nouveau mot de passe."
      submitLabel="Envoyer le lien de réinitialisation"
      fields={[{ name: "email", label: "Adresse e-mail", type: "email" }]}
      links={[["/login", "Retour à la connexion"]]}
    />
  );
}
