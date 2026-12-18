"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { usePermission } from "@/src/core/Permissions/use-permission";
import { useAppDispatch, useAppSelector } from "@/src/store/hooks";
import { setTenant } from "@/src/store/slices/tenant.slice";
import {
  getSchoolProfile,
  saveSchoolProfile,
  type SchoolProfileInput,
} from "../settings.service";
import { useForm } from "react-hook-form";

const fields: {
  name: keyof SchoolProfileInput;
  label: string;
  type?: string;
  required?: boolean;
}[] = [
  { name: "name", label: "Nom de l’établissement", required: true },
  { name: "slug", label: "Identifiant URL", required: true },
  { name: "school_type", label: "Type d’établissement" },
  { name: "phone", label: "Téléphone", type: "tel" },
  { name: "email", label: "Adresse e-mail", type: "email" },
  { name: "website", label: "Site web", type: "url" },
  { name: "address_line", label: "Adresse" },
  { name: "city", label: "Ville" },
  { name: "commune", label: "Commune" },
  { name: "department", label: "Département" },
  { name: "country", label: "Pays", required: true },
  { name: "director_name", label: "Nom du directeur" },
  { name: "director_phone", label: "Téléphone du directeur", type: "tel" },
  { name: "director_email", label: "E-mail du directeur", type: "email" },
  { name: "promoter_name", label: "Nom du fondateur / promoteur" },
  {
    name: "promoter_phone",
    label: "Téléphone du fondateur / promoteur",
    type: "tel",
  },
  {
    name: "promoter_email",
    label: "E-mail du fondateur / promoteur",
    type: "email",
  },
];

const inputClass =
  "mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10";

export function SchoolProfileSettings() {
  const school = useAppSelector((state) => state.tenant.active);
  const dispatch = useAppDispatch();
  const { can } = usePermission();
  const client = useQueryClient();
  const [logo, setLogo] = useState<File | null>(null);
  const [logoError, setLogoError] = useState("");
  const profile = useQuery({
    queryKey: ["school-profile", school?.id],
    queryFn: () => getSchoolProfile(school!.id),
    enabled: Boolean(school?.id),
  });
  const form = useForm<SchoolProfileInput>();
  useEffect(() => {
    const data = profile.data;
    if (!data) return;
    form.reset({
      name: data.name,
      slug: data.slug,
      school_type: data.school_type ?? "",
      phone: data.phone ?? "",
      email: data.email ?? "",
      website: data.website ?? "",
      address_line: data.address.line ?? "",
      city: data.address.city ?? "",
      commune: data.address.commune ?? "",
      department: data.address.department ?? "",
      country: data.address.country ?? "",
      director_name: data.director.name ?? "",
      director_phone: data.director.phone ?? "",
      director_email: data.director.email ?? "",
      promoter_name: data.promoter.name ?? "",
      promoter_phone: data.promoter.phone ?? "",
      promoter_email: data.promoter.email ?? "",
    });
  }, [profile.data, form]);
  const save = useMutation({
    mutationFn: (values: SchoolProfileInput) =>
      saveSchoolProfile(school!.id, values, logo),
    onSuccess: async (data) => {
      await client.invalidateQueries({
        queryKey: ["school-profile", school?.id],
      });
      await client.invalidateQueries({
        queryKey: ["school-dashboard", school?.id],
      });
      if (school)
        dispatch(setTenant({ ...school, name: data.name, slug: data.slug, logo_url: data.logo_url }));
      setLogo(null);
    },
  });

  if (!school)
    return (
      <main className="mx-auto max-w-4xl p-6">
        <p className="rounded-2xl bg-amber-50 p-5 text-sm text-amber-900">
          Aucun établissement actif n’est sélectionné.
        </p>
      </main>
    );
  if (!can("schools.update"))
    return (
      <main className="mx-auto max-w-4xl p-6">
        <p className="rounded-2xl bg-amber-50 p-5 text-sm text-amber-900">
          Votre rôle ne permet pas de modifier le profil de l’établissement.
        </p>
      </main>
    );

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-5 py-8 sm:px-8">
      <header>
        <Link
          href="/dashboard/settings"
          className="inline-flex items-center gap-1 text-sm font-semibold text-blue-800 hover:underline"
        >
          <ArrowLeft aria-hidden="true" className="size-4" /> Configuration
        </Link>
        <p className="mt-6 text-xs font-semibold uppercase tracking-[.16em] text-blue-700">
          {school.name}
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
          Profil de l’établissement
        </h1>
      </header>
      {profile.isError && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          {profile.error.message}
        </div>
      )}
      {save.isError && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          {save.error.message}
        </div>
      )}
      {save.isSuccess && (
        <div
          role="status"
          className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
        >
          Le profil de l’établissement a été enregistré.
        </div>
      )}
      {profile.isPending ? (
        <div className="h-96 animate-pulse rounded-3xl bg-white" />
      ) : (
        profile.data && (
          <form
            onSubmit={form.handleSubmit((values) => save.mutate(values))}
            className="space-y-5"
          >
            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <h2 className="text-lg font-semibold text-slate-900">
                Identité et coordonnées
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Informations de contact visibles par les membres de la
                communauté scolaire.
              </p>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {fields.slice(0, 6).map((field) => (
                  <label
                    key={field.name}
                    className="text-sm font-medium text-slate-700"
                  >
                    {field.label}
                    {field.required && <span className="text-red-600"> *</span>}
                    <input
                      type={field.type ?? "text"}
                      {...form.register(field.name, {
                        required: field.required
                          ? `${field.label} est obligatoire.`
                          : false,
                      })}
                      className={inputClass}
                    />
                    {form.formState.errors[field.name] && (
                      <span className="mt-1 block text-xs text-red-700">
                        {String(form.formState.errors[field.name]?.message)}
                      </span>
                    )}
                  </label>
                ))}
              </div>
            </section>
            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <h2 className="text-lg font-semibold text-slate-900">
                Logo de l’établissement
              </h2>
              <div className="mt-4 flex flex-wrap items-center gap-5">
                {profile.data.logo_url ? (
                  <div
                    role="img"
                    aria-label={`Logo de ${profile.data.name}`}
                    style={{
                      backgroundImage: `url("${profile.data.logo_url}")`,
                    }}
                    className="size-20 rounded-2xl border border-slate-200 bg-contain bg-center bg-no-repeat"
                  />
                ) : (
                  <span className="flex size-20 items-center justify-center rounded-2xl bg-blue-50 text-sm font-bold text-blue-800">
                    {profile.data.name.slice(0, 2).toUpperCase()}
                  </span>
                )}
                <label className="text-sm font-medium text-slate-700">
                  Choisir un nouveau logo
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(event) => {
                      const file = event.target.files?.[0] ?? null;
                      if (file && file.size > 2 * 1024 * 1024) {
                        setLogoError("Le logo doit peser 2 Mo maximum.");
                        setLogo(null);
                        return;
                      }
                      setLogoError("");
                      setLogo(file);
                    }}
                    className="mt-2 block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-blue-800 hover:file:bg-blue-100"
                  />
                  <span className="mt-1 block text-xs font-normal text-slate-500">
                    Image de 2 Mo maximum.
                  </span>
                </label>
              </div>
              {logoError && (
                <p role="alert" className="mt-3 text-sm text-red-700">
                  {logoError}
                </p>
              )}
            </section>
            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <h2 className="text-lg font-semibold text-slate-900">Adresse</h2>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {fields.slice(6, 11).map((field) => (
                  <label
                    key={field.name}
                    className="text-sm font-medium text-slate-700"
                  >
                    {field.label}
                    {field.required && <span className="text-red-600"> *</span>}
                    <input
                      type="text"
                      {...form.register(field.name, {
                        required: field.required
                          ? `${field.label} est obligatoire.`
                          : false,
                      })}
                      className={inputClass}
                    />
                    {form.formState.errors[field.name] && (
                      <span className="mt-1 block text-xs text-red-700">
                        {String(form.formState.errors[field.name]?.message)}
                      </span>
                    )}
                  </label>
                ))}
              </div>
            </section>
            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <h2 className="text-lg font-semibold text-slate-900">
                Direction et promoteur
              </h2>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {fields.slice(11).map((field) => (
                  <label
                    key={field.name}
                    className="text-sm font-medium text-slate-700"
                  >
                    {field.label}
                    <input
                      type={field.type ?? "text"}
                      {...form.register(field.name)}
                      className={inputClass}
                    />
                  </label>
                ))}
              </div>
            </section>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-500">
                Statut actuel : {profile.data.status}
              </p>
              <button
                disabled={
                  save.isPending ||
                  (!form.formState.isDirty && !logo) ||
                  Boolean(logoError)
                }
                className="rounded-xl bg-blue-800 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {save.isPending ? "Enregistrement…" : "Enregistrer le profil"}
              </button>
            </div>
          </form>
        )
      )}
    </main>
  );
}
