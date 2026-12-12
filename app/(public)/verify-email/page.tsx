import { AuthForm } from "@/src/components/forms/auth-form";
import { ResendVerificationForm } from "@/src/components/forms/resend-verification-form";

interface VerifyEmailPageProps { searchParams: Promise<{ email?: string | string[] }> }

export default async function VerifyEmailPage({ searchParams }: VerifyEmailPageProps) {
  const params = await searchParams;
  const email = typeof params.email === "string" ? params.email : "";
  return <div className="flex min-h-dvh flex-col items-center justify-center gap-6 py-8">
    <AuthForm
      action="verify"
      title="Vérifier votre adresse e-mail"
      description="Saisissez le code à six chiffres envoyé à votre adresse."
      submitLabel="Vérifier mon adresse"
      initial={{ email }}
      fields={[
        { name: "email", label: "Adresse e-mail", type: "email" },
        { name: "otp", label: "Code de vérification" },
      ]}
      links={[["/login", "Retour à la connexion"]]}
    />
    <ResendVerificationForm initialEmail={email} />
  </div>;
}
