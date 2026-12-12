import { AuthForm } from "@/src/components/forms/auth-form";

interface ResetPasswordPageProps {
  searchParams: Promise<{ token?: string | string[]; email?: string | string[] }>;
}

export default async function ResetPasswordPage({ searchParams }: ResetPasswordPageProps) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : "";
  const email = typeof params.email === "string" ? params.email : "";

  return (
    <AuthForm
      action="reset"
      title="Créer un nouveau mot de passe"
      description="Choisissez un nouveau mot de passe pour retrouver l’accès à votre compte."
      submitLabel="Réinitialiser le mot de passe"
      initial={{ token, email }}
      fields={[
        { name: "token", label: "Jeton de réinitialisation", hidden: true },
        { name: "email", label: "Adresse e-mail", type: "email" },
        { name: "password", label: "Nouveau mot de passe", type: "password" },
        { name: "password_confirmation", label: "Confirmer le mot de passe", type: "password" },
      ]}
      links={[["/login", "Retour à la connexion"]]}
    />
  );
}
