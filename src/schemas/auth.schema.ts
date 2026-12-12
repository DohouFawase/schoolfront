/** Schémas Zod de l'authentification, partagés par les formulaires et les routes Next.js. */
import { z } from "zod";

const required = z.string().min(1, "Champ obligatoire.");

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Adresse e-mail invalide.").max(255, "255 caractères maximum."));

const newPassword = z.string().min(8, "8 caractères minimum.");

const studentPassword = z
  .string()
  .min(10, "10 caractères minimum.")
  .regex(/\p{L}/u, "Ajoutez au moins une lettre.")
  .regex(/\p{N}/u, "Ajoutez au moins un chiffre.");

const confirmed = (data: { password: string; password_confirmation: string }) =>
  data.password === data.password_confirmation;

const mismatch = {
  path: ["password_confirmation"],
  message: "Les mots de passe ne correspondent pas.",
};

export const loginSchema = z
  .object({
    kind: z.enum(["staff", "student", "parent"]),
    school: z.string().trim().toLowerCase(),
    identifier: required.trim().max(255, "255 caractères maximum."),
    password: required,
  })
  .superRefine(({ kind, school, identifier }, ctx) => {
    if (kind !== "staff" && !/^[a-z0-9_-]{1,100}$/.test(school)) {
      ctx.addIssue({ code: "custom", path: ["school"], message: "Identifiant d'établissement invalide." });
    }
    // Seul l'élève peut utiliser un matricule.
    if (kind !== "student" && !z.email().safeParse(identifier).success) {
      ctx.addIssue({ code: "custom", path: ["identifier"], message: "Adresse e-mail invalide." });
    }
  });

export const registerSchema = z
  .object({
    name: required.trim().max(255, "255 caractères maximum."),
    email,
    password: newPassword,
    password_confirmation: required,
  })
  .refine(confirmed, mismatch);

export const emailSchema = z.object({ email });

export const verifyEmailSchema = z.object({
  email,
  otp: z.string().trim().regex(/^\d{6}$/, "Le code contient 6 chiffres."),
});

export const resetPasswordSchema = z
  .object({
    token: z.string().min(1, "Lien invalide ou expiré."),
    email,
    password: newPassword,
    password_confirmation: required,
  })
  .refine(confirmed, mismatch);

export const changePasswordSchema = z
  .object({
    current_password: required,
    password: studentPassword,
    password_confirmation: required,
  })
  .refine(confirmed, mismatch);

/** Une entrée par action de /api/auth/[action]. */
export const authSchemas = {
  login: loginSchema,
  register: registerSchema,
  forgot: emailSchema,
  resend: emailSchema,
  verify: verifyEmailSchema,
  reset: resetPasswordSchema,
  password: changePasswordSchema,
};

export type AuthAction = keyof typeof authSchemas;
