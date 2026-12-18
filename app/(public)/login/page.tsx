import { AuthForm } from "@/src/components/forms/auth-form";

export default function LoginPage() {
  return (
    <AuthForm
      action="login"
      title="Connexion"
      submitLabel="Se connecter"
      initial={{ kind: "staff" }}
      fields={[
        {
          name: "kind",
          label: "Type de compte",
          options: [
            ["staff", "Personnel"],
            ["student", "Élève"],
            ["parent", "Parent"],
          ],
        },
        {
          name: "school",
          label: "Identifiant de l’établissement",
          onlyFor: ["student", "parent"],
        },
        { name: "identifier", label: "E-mail ou matricule" },
        { name: "password", label: "Mot de passe", type: "password" },
      ]}
      links={[
        ["/forgot-password", "Mot de passe oublié ?"],
        ["/register", "Créer un compte"],
      ]}
    />
  );
}
