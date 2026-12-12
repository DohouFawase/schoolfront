import { AuthForm } from "@/src/components/forms/auth-form";

export default function RegisterPage() {
  return <AuthForm
    action="register"
    title="Créer un compte"
    description="Créez votre compte puis confirmez votre adresse e-mail avec le code reçu."
    submitLabel="Créer mon compte"
    fields={[
      { name: "name", label: "Nom complet" },
      { name: "email", label: "Adresse e-mail", type: "email" },
      { name: "password", label: "Mot de passe", type: "password" },
      { name: "password_confirmation", label: "Confirmer le mot de passe", type: "password" },
    ]}
    links={[["/login", "J’ai déjà un compte"]]}
  />;
}
