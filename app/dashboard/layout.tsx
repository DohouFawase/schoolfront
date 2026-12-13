"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useAuth } from "@/src/core/Auth/use-auth";
import { usePermission } from "@/src/core/Permissions/use-permission";
import { workspaceModules } from "@/src/modules/Workspace/workspace.registry";
import { useAppSelector } from "@/src/store/hooks";

type NavItem = { label: string; href: string; icon: string };
const paths: Record<string, string> = {
  home: "M3 10.5 12 3l9 7.5M5.5 9v11h13V9M9 20v-6h6v6",
  people: "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m8-14a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm5 3v6m-3-3h6",
  calendar: "M8 2v4m8-4v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14H3V6a2 2 0 0 1 2-2Z",
  file: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Zm0 0v6h6m-12 4h8m-8 4h8",
  building: "M3 21h18M5 21V7l8-4v18m-4-14h.01M9 11h.01M9 15h.01M9 19h.01m8-9h.01m0 4h.01m0 4h.01M13 7h6v14",
  book: "M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z",
  check: "M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11",
  money: "M12 2v20m5-15H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6",
  list: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
  bell: "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12h4",
  chart: "M3 3v18h18M8 15l4-4 4 3 5-7",
  settings: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0-6v2m0 16v2m10-10h-2M4 12H2m17.07-7.07-1.42 1.42M6.35 17.65l-1.42 1.42m14.14 0-1.42-1.42M6.35 6.35 4.93 4.93",
  logout: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4m7 14 5-5-5-5m5 5H9",
  menu: "M4 6h16M4 12h16M4 18h16",
  chevron: "m9 18 6-6-6-6",
  profile: "M20 21a8 8 0 1 0-16 0m8-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z",
};
const moduleIcons: Record<string, string> = {
  "academic-years": paths.calendar, students: paths.people, enrollments: paths.file,
  teachers: paths.people, staff: paths.people, parents: paths.people, classes: paths.building,
  subjects: paths.book, attendance: paths.check, fees: paths.money, payments: paths.money,
  timetables: paths.calendar,
  "teaching-assignments": paths.people,
  homework: paths.list, documents: paths.file, notifications: paths.bell,
  "school-levels": paths.building, "finance-report": paths.chart,
  "attendance-report": paths.chart, inbox: paths.bell,
};
function Icon({ d, className = "size-[18px]" }: { d: string; className?: string }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={className}><path d={d} /></svg>;
}
function avatar(name?: string) { return (name ?? "U").trim().split(/\s+/).slice(0, 2).map((word) => word[0]?.toUpperCase()).join("") || "U"; }

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { kind, user, signOut } = useAuth();
  const { can, canAny } = usePermission();
  const tenant = useAppSelector((state) => state.tenant.active);
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const canEditSchool = kind === "staff" && can("schools.update");
  const staffItems: NavItem[] = workspaceModules.filter((item) => can(item.permission)).map((item) => ({
    label: item.label,
    href: item.key === "finance-report" ? "/dashboard/accounting#reports" : item.key === "payments" ? "/dashboard/accounting#payments" : `/dashboard/${item.key}`,
    icon: moduleIcons[item.key] ?? paths.file,
  }));
  const accountingItem: NavItem[] = kind === "staff" && canAny(["finance.fees.view", "finance.payments.view", "finance.reports.view"]) ? [{ label: "Espace comptable", href: "/dashboard/accounting", icon: paths.money }] : [];
  const gradebookItem: NavItem[] = kind === "staff" && canAny(["grades.evaluations.view", "grades.record"]) ? [{ label: "Cahier de notes", href: "/dashboard/gradebook", icon: paths.book }] : [];
  const portal: NavItem[] = kind === "parent" ? [{ label: "Suivi des enfants", href: "/dashboard/portal", icon: paths.people }] : kind === "student" ? [{ label: "Mon espace élève", href: "/dashboard/portal", icon: paths.book }] : [];
  const nav: NavItem[] = [
    { label: "Accueil", href: "/dashboard", icon: paths.home }, ...portal, ...accountingItem, ...gradebookItem, ...staffItems,
    ...(kind === "staff" && canAny(["grades.view", "grades.record", "grades.settings.view"]) ? [{ label: "Notes et barèmes", href: "/dashboard/grades/settings", icon: paths.book }] : []),
    ...(kind === "staff" && (can("schools.update") || can("grades.settings.view") || can("academics.years.update") || can("parents.manage")) ? [{ label: "Configuration", href: "/dashboard/settings", icon: paths.settings }] : []),
  ];
  const schoolProfileHref = canEditSchool ? "/dashboard/settings/school" : "/dashboard";

  return <div className="min-h-dvh bg-[#f4f7fb] lg:flex">
    {mobileOpen && <button aria-label="Fermer le menu" onClick={() => setMobileOpen(false)} className="fixed inset-0 z-30 bg-slate-950/30 lg:hidden" />}
    <aside className={`fixed inset-y-0 left-0 z-40 flex w-[min(18rem,85vw)] flex-col border-r border-slate-200 bg-white shadow-xl transition-transform duration-200 lg:sticky lg:top-0 lg:h-dvh lg:w-[17rem] lg:translate-x-0 lg:shadow-none ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`}>
      <div className="border-b border-slate-100 px-5 py-5"><Link href="/dashboard" className="flex items-center gap-3" onClick={() => setMobileOpen(false)}><span className="flex size-10 items-center justify-center rounded-xl bg-blue-800 text-white"><Icon d={paths.building} className="size-5" /></span><span><b className="block text-base font-extrabold tracking-tight text-slate-900">SCHOLLFOLLOW</b><span className="mt-0.5 block max-w-48 truncate text-xs text-slate-500">{tenant?.name ?? "Espace personnel"}</span></span></Link></div>
      {tenant && kind === "staff" && can("schools.view") && <Link href={schoolProfileHref} onClick={() => setMobileOpen(false)} className="mx-3 mt-4 flex items-center gap-3 rounded-xl border border-blue-100 bg-blue-50/70 p-3 hover:bg-blue-50"><span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white text-blue-800"><Icon d={paths.building} /></span><span className="min-w-0 flex-1"><b className="block truncate text-xs text-slate-900">{tenant.name}</b><span className="mt-0.5 block text-[11px] text-slate-500">{canEditSchool ? "Profil de l’établissement" : "Établissement actif"}</span></span>{canEditSchool && <span className="text-[11px] font-semibold text-blue-800">Modifier</span>}</Link>}
      <nav aria-label="Navigation principale" className="mt-4 flex-1 space-y-1 overflow-y-auto px-3 pb-5"><p className="px-3 pb-2 pt-1 text-[10px] font-bold uppercase tracking-[.18em] text-slate-400">Menu principal</p>
        {nav.map((item) => { const active = item.href === "/dashboard" ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`); return <Link key={item.href} href={item.href} onClick={() => setMobileOpen(false)} className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition ${active ? "bg-blue-800 text-white shadow-sm shadow-blue-900/15" : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"}`}><Icon d={item.icon} /><span className="truncate">{item.label}</span>{active && <span className="ml-auto size-1.5 rounded-full bg-white" />}</Link>; })}
        {kind === "staff" && (can("schools.update") || can("grades.settings.view") || can("academics.years.update") || can("parents.manage")) && <><p className="px-3 pb-2 pt-6 text-[10px] font-bold uppercase tracking-[.18em] text-slate-400">Administration</p><Link href="/dashboard/settings" onClick={() => setMobileOpen(false)} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium ${pathname.startsWith("/dashboard/settings") ? "bg-blue-50 text-blue-800" : "text-slate-600 hover:bg-slate-100"}`}><Icon d={paths.settings} /><span>Réglages de l’école</span></Link>{canEditSchool && <Link href="/dashboard/settings/school" onClick={() => setMobileOpen(false)} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium ${pathname === "/dashboard/settings/school" ? "bg-blue-50 text-blue-800" : "text-slate-600 hover:bg-slate-100"}`}><Icon d={paths.building} /><span>Profil établissement</span></Link>}</>}
      </nav>
      <div className="border-t border-slate-100 p-3"><Link href="/dashboard/settings/account" className="flex items-center gap-3 rounded-xl p-2 hover:bg-slate-50"><span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-bold text-slate-700">{avatar(user?.name)}</span><span className="min-w-0 flex-1"><b className="block truncate text-sm text-slate-800">{user?.name}</b><span className="block truncate text-xs text-slate-500">{user?.email}</span></span></Link><button onClick={() => void signOut()} className="mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-500 hover:bg-red-50 hover:text-red-700"><Icon d={paths.logout} className="size-4" />Se déconnecter</button></div>
    </aside>
    <div className="min-w-0 flex-1">
      <header className="sticky top-0 z-20 flex h-[4.25rem] items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md sm:px-7"><div className="flex min-w-0 items-center gap-3"><button aria-label="Ouvrir le menu" onClick={() => setMobileOpen(true)} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"><Icon d={paths.menu} /></button><p className="truncate text-sm font-semibold text-slate-700">{tenant?.name ?? "Mon espace"}</p></div>
        <div className="relative flex items-center gap-2 sm:gap-3">{tenant && kind === "staff" && <Link href={schoolProfileHref} className="hidden items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:border-blue-200 hover:text-blue-800 sm:flex"><Icon d={paths.building} className="size-4" /><span className="max-w-36 truncate">{canEditSchool ? "Profil établissement" : tenant.name}</span>{canEditSchool && <Icon d={paths.chevron} className="size-3.5" />}</Link>}
          <button onClick={() => setProfileOpen((value) => !value)} aria-expanded={profileOpen} aria-label="Ouvrir le menu du profil" className="flex items-center gap-2 rounded-full p-1 pr-2 hover:bg-slate-100"><span className="flex size-8 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-900">{avatar(user?.name)}</span><span className="hidden max-w-32 truncate text-xs font-semibold text-slate-700 sm:block">{user?.name}</span><Icon d="m7 10 5 5 5-5" className="size-3.5 text-slate-500" /></button>
          {profileOpen && <><button aria-label="Fermer le menu du profil" className="fixed inset-0 z-20 cursor-default" onClick={() => setProfileOpen(false)} /><div className="absolute right-0 top-12 z-30 w-64 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl"><div className="border-b border-slate-100 px-3 py-3"><b className="block truncate text-sm text-slate-900">{user?.name}</b><span className="mt-1 block truncate text-xs text-slate-500">{user?.email}</span>{tenant && <span className="mt-2 block truncate text-xs font-medium text-blue-800">{tenant.name}</span>}</div>{canEditSchool && <Link href="/dashboard/settings/school" onClick={() => setProfileOpen(false)} className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm text-slate-700 hover:bg-slate-50"><Icon d={paths.building} className="size-4" />Modifier l’établissement</Link>}<Link href="/dashboard/settings/account" onClick={() => setProfileOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm text-slate-700 hover:bg-slate-50"><Icon d={paths.profile} className="size-4" />Mon profil</Link><button onClick={() => void signOut()} className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm text-red-700 hover:bg-red-50"><Icon d={paths.logout} className="size-4" />Se déconnecter</button></div></>}
        </div>
      </header>
      <main className="min-w-0">{children}</main>
    </div>
  </div>;
}
