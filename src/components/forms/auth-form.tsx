"use client";

import { useState } from "react";
import { Check, GraduationCap, ShieldCheck } from "lucide-react";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { useRouter } from "next/navigation";
import { authSchemas, type AuthAction } from "../../schemas/auth.schema";
import { authPost, type AuthResult } from "../../core/Auth/auth.service";
import { useAppDispatch } from "../../store/hooks";
import { authResolved } from "../../store/slices/auth.slice";
import { setTenant } from "../../store/slices/tenant.slice";

export interface Field {
  name: string;
  label: string;
  type?: "text" | "email" | "password";
  options?: [value: string, label: string][];
  onlyFor?: string[];
  optional?: boolean;
  hidden?: boolean;
}

type Values = Record<string, string>;

interface Props {
  action: AuthAction;
  title: string;
  description?: string;
  fields: Field[];
  submitLabel: string;
  initial?: Record<string, string>;
  links?: [href: string, label: string][];
}

const input =
  "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10 aria-invalid:border-rose-400 aria-invalid:focus:ring-rose-400/10";

export function AuthForm({
  action,
  title,
  description,
  fields,
  submitLabel,
  initial = {},
  links = [],
}: Props) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [result, setResult] = useState<AuthResult | null>(null);
  const [show, setShow] = useState(false);
  const resolvedAction: AuthAction =
    typeof action === "string" &&
    Object.prototype.hasOwnProperty.call(authSchemas, action)
      ? action
      : "login";
  const schema = authSchemas[resolvedAction] as unknown as z.ZodType<
    Values,
    Values
  >;
  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema) as Resolver<Values>,
    defaultValues: {
      ...Object.fromEntries(fields.map((field) => [field.name, ""])),
      ...initial,
    },
  });
  const kind = useWatch({ control, name: "kind" });

  const submit = handleSubmit(async (values) => {
    setResult(null);
    const response = await authPost(resolvedAction, values);
    setResult(response);
    if (
      resolvedAction === "login" &&
      response.code === "EMAIL_VERIFICATION_REQUIRED" &&
      values.kind === "staff" &&
      values.identifier
    ) {
      router.push(
        `/verify-email?email=${encodeURIComponent(values.identifier)}`,
      );
      return;
    }
    if (response.context) {
      dispatch(authResolved(response.context));
      dispatch(setTenant(response.context.tenant));
    }
    Object.entries(response.errors ?? {}).forEach(([name, messages]) => {
      setError(name, { message: messages[0] });
    });
    if (response.redirect) {
      router.push(response.redirect);
      router.refresh();
    }
  });

  const visibleFields = fields.filter(
    (field) => !field.onlyFor || field.onlyFor.includes(kind),
  );

  return (
    <main className="relative isolate flex min-h-dvh items-center justify-center overflow-hidden bg-[var(--background)] px-4 py-8 sm:px-8">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-4xl bg-white shadow-[0_32px_100px_-40px_rgba(15,38,77,0.35)] lg:min-h-165 lg:grid-cols-[0.92fr_1.08fr]">
        <section className="relative hidden flex-col justify-between overflow-hidden bg-[var(--primary)] p-10 text-white lg:flex xl:p-12">
          <div
            aria-hidden="true"
            className="absolute -right-24 top-24 size-80 rounded-full border border-white/10"
          />
          <div
            aria-hidden="true"
            className="absolute -right-12 top-36 size-56 rounded-full border border-white/10"
          />
          <div className="relative flex items-center gap-3">
            <div className="flex size-11 items-center justify-center rounded-2xl bg-white text-blue-900 shadow-lg shadow-black/10">
              <SchoolMark />
            </div>
            <span className="text-sm font-bold tracking-[0.16em]">
              OMO ILÉ ÌWÉ
            </span>
          </div>
          <div className="relative max-w-md py-14">
            <p className="mb-5 text-xs font-semibold uppercase tracking-[0.24em] text-blue-200">
              Votre espace scolaire
            </p>
            <h2 className="text-4xl font-semibold leading-[1.15] tracking-tight xl:text-[2.8rem]">
              Le suivi scolaire,{" "}
              <span className="text-blue-200">en toute simplicité.</span>
            </h2>
            <p className="mt-6 max-w-sm text-base leading-7 text-blue-100/80">
              Retrouvez les informations et les services de votre établissement
              dans un espace unique et sécurisé.
            </p>
            <div className="mt-10 flex items-center gap-3 text-sm text-blue-100/80">
              <span
                className="flex size-8 items-center justify-center rounded-full bg-white/10"
                aria-hidden="true"
              >
                <Check className="size-4" />
              </span>
              Un accès adapté à chaque profil
            </div>
          </div>
          <p className="relative text-xs text-blue-200/70">
            Un espace pensé pour accompagner la réussite.
          </p>
        </section>

        <section className="flex flex-col justify-center px-6 py-8 sm:px-12 sm:py-12 lg:px-14 xl:px-16">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="flex size-10 items-center justify-center rounded-xl bg-blue-900 text-white">
              <SchoolMark />
            </div>
            <span className="text-xs font-bold tracking-[0.16em] text-slate-800">
              OMO ILÉ ÌWÉ
            </span>
          </div>
          <div className="mb-8">
            <p className="mb-2 text-sm font-semibold text-blue-700">
              Bienvenue
            </p>
            <h1 className="text-3xl font-semibold tracking-tight text-slate-900">
              {title}
            </h1>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              {description ??
                "Connectez-vous pour accéder à votre espace scolaire."}
            </p>
          </div>

          <form onSubmit={submit} noValidate className="flex flex-col gap-5">
            {visibleFields.map((field) => {
              const id = `${resolvedAction}-${field.name}`;
              const error = errors[field.name]?.message;
              const inputProps = {
                id,
                className: input,
                "aria-invalid": Boolean(error),
                ...register(field.name),
              };

              if (field.hidden)
                return <input key={field.name} {...inputProps} type="hidden" />;

              return (
                <div key={field.name} className="flex flex-col gap-2">
                  <label
                    htmlFor={id}
                    className="text-sm font-medium text-slate-700"
                  >
                    {field.label}
                  </label>
                  {field.options ? (
                    <select {...inputProps}>
                      {field.options.map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      {...inputProps}
                      type={
                        field.type === "password" && show
                          ? "text"
                          : (field.type ?? "text")
                      }
                      autoComplete={
                        field.name === "identifier"
                          ? "username"
                          : field.type === "password"
                            ? "current-password"
                            : undefined
                      }
                      placeholder={
                        field.name === "school"
                          ? "ex. mon-etablissement"
                          : field.name === "identifier" ||
                              field.name === "email"
                            ? "nom@exemple.com"
                            : undefined
                      }
                    />
                  )}
                  {error && (
                    <p className="text-sm text-rose-600">{String(error)}</p>
                  )}
                </div>
              );
            })}

            {fields.some((field) => field.type === "password") && (
              <label className="-mt-2 flex w-fit cursor-pointer items-center gap-2 text-sm text-slate-600">
                <input
                  type="checkbox"
                  checked={show}
                  onChange={() => setShow(!show)}
                  className="size-4 rounded border-slate-300 accent-blue-700"
                />
                Afficher le mot de passe
              </label>
            )}
            {errors.token && (
              <p role="alert" className="text-sm text-rose-600">
                {String(errors.token.message)}
              </p>
            )}
            {result?.message && (
              <p
                role="alert"
                className={`rounded-xl px-4 py-3 text-sm ${result.ok ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}
              >
                {result.message}
              </p>
            )}
            <button
              disabled={isSubmitting}
              className="mt-1 inline-flex min-h-12 items-center justify-center rounded-xl bg-blue-800 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-900/15 transition hover:bg-blue-900 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-600/25 disabled:cursor-wait disabled:opacity-60"
            >
              {isSubmitting ? "Connexion en cours…" : submitLabel}
            </button>
          </form>

          <div className="mt-6 flex flex-col gap-3 text-sm">
            {links.map(([href, label], index) => (
              <a
                key={href}
                href={href}
                className={
                  index === 0
                    ? "font-medium text-blue-700 transition hover:text-blue-900 hover:underline"
                    : "text-center text-slate-500 transition hover:text-slate-800"
                }
              >
                {label}
              </a>
            ))}
          </div>
          <p className="mt-9 flex items-center justify-center gap-2 text-xs text-slate-400">
            <ShieldCheck aria-hidden="true" className="size-4" /> Connexion sécurisée
          </p>
        </section>
      </div>
    </main>
  );
}

function SchoolMark() {
  return <GraduationCap aria-hidden="true" className="size-6" strokeWidth={1.8} />;
}
