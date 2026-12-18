"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  Banknote,
  Bell,
  BookOpen,
  CalendarDays,
  ChartNoAxesCombined,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  FileText,
  House,
  List,
  LogOut,
  Menu,
  School,
  Settings,
  UserRound,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/src/core/Auth/use-auth";
import { usePermission } from "@/src/core/Permissions/use-permission";
import { schoolApi } from "@/src/core/API/school-api";
import { workspaceModules } from "@/src/modules/Workspace/workspace.registry";
import { useAppSelector } from "@/src/store/hooks";

type NavItem = { label: string; href: string; icon: LucideIcon };
const paths: Record<string, LucideIcon> = {
  home: House,
  people: UsersRound,
  calendar: CalendarDays,
  file: FileText,
  building: School,
  book: BookOpen,
  check: CheckSquare,
  money: Banknote,
  list: List,
  bell: Bell,
  chart: ChartNoAxesCombined,
  settings: Settings,
  logout: LogOut,
  menu: Menu,
  chevron: ChevronRight,
  profile: UserRound,
};
const moduleIcons: Record<string, LucideIcon> = {
  "academic-years": paths.calendar, students: paths.people, enrollments: paths.file,
  teachers: paths.people, staff: paths.people, parents: paths.people, classes: paths.building,
  subjects: paths.book, attendance: paths.check, fees: paths.money, payments: paths.money,
  timetables: paths.calendar,
  "teaching-assignments": paths.people,
  homework: paths.list, documents: paths.file, notifications: paths.bell,
  "school-levels": paths.building, "finance-report": paths.chart,
  "attendance-report": paths.chart, inbox: paths.bell,
};
function Icon({ d: IconComponent, className = "size-[18px]" }: { d: LucideIcon; className?: string }) {
  return <IconComponent aria-hidden="true" strokeWidth={1.7} className={className} />;
}
function SchoolLogo({ src, name }: { src?: string | null; name: string }) {
  const [failed, setFailed] = useState(false);
  return <span className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white text-[var(--forest)] ring-1 ring-white/20">
    {src && !failed ? <Image src={src} alt={`Logo de ${name}`} width={36} height={36} unoptimized className="size-full object-contain p-1" onError={() => setFailed(true)} /> : <Icon d={paths.building} />}
  </span>;
}
function avatar(name?: string) { return (name ?? "U").trim().split(/\s+/).slice(0, 2).map((word) => word[0]?.toUpperCase()).join("") || "U"; }
function activeYearName(value: unknown): string | undefined {
  const record = value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
  const rows = Array.isArray(value) ? value : record && Array.isArray(record.data) ? record.data : record && Array.isArray(record.items) ? record.items : [];
  const active = rows.find((row) => row && typeof row === "object" && (row as Record<string, unknown>).status === "active") ?? rows[0];
  if (!active || typeof active !== "object") return undefined;
  const name = (active as Record<string, unknown>).name;
  return typeof name === "string" ? name : undefined;
}

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { kind, user, signOut } = useAuth();
  const { can, canAny, hasRole } = usePermission();
  const tenant = useAppSelector((state) => state.tenant.active);
  const authStatus = useAppSelector((state) => state.auth.status);
  const academicYear = useQuery({
    queryKey: ["shell-academic-year", tenant?.id],
    enabled: kind === "staff" && Boolean(tenant?.id) && can("academics.years.view"),
    staleTime: 60_000,
    queryFn: async () => activeYearName(await schoolApi.get<unknown>(tenant!.id, "academic-years")),
  });
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const isTeacher = hasRole("Teacher");
  const canEditSchool = kind === "staff" && can("schools.update");
  const staffItems: NavItem[] = workspaceModules.filter((item) =>
    can(item.permission) &&
    !(isTeacher && ["teaching-assignments", "subjects", "enrollments"].includes(item.key))
  ).map((item) => ({
    label: item.label,
    href: item.key === "finance-report" ? "/dashboard/accounting#reports" : item.key === "payments" ? "/dashboard/accounting#payments" : `/dashboard/${item.key}`,
    icon: moduleIcons[item.key] ?? paths.file,
  }));
  const accountingItem: NavItem[] = kind === "staff" && canAny(["finance.fees.view", "finance.payments.view", "finance.reports.view"]) ? [{ label: "Espace comptable", href: "/dashboard/accounting", icon: paths.money }] : [];
  const gradebookItem: NavItem[] = kind === "staff" && canAny(["grades.evaluations.view", "grades.record"]) ? [{ label: "Cahier de notes", href: "/dashboard/gradebook", icon: paths.book }] : [];
  const portal: NavItem[] = kind === "parent" ? [{ label: "Suivi des enfants", href: "/dashboard/portal", icon: paths.people }] : kind === "student" ? [{ label: "Mon espace élève", href: "/dashboard/portal", icon: paths.book }] : [];
  const nav: NavItem[] = [
    { label: "Accueil", href: "/dashboard", icon: paths.home }, ...portal, ...accountingItem, ...gradebookItem, ...staffItems,
    ...(kind === "staff" && !isTeacher && canAny(["grades.view", "grades.record", "grades.settings.view"]) ? [{ label: "Notes et barèmes", href: "/dashboard/grades/settings", icon: paths.book }] : []),
    ...(kind === "staff" && (can("schools.update") || can("grades.settings.view") || can("academics.years.update") || can("parents.manage")) ? [{ label: "Configuration", href: "/dashboard/settings", icon: paths.settings }] : []),
  ];
  const allowedPaths = new Set(nav.map((item) => item.href.split("#")[0]));
  if (kind) {
    allowedPaths.add("/dashboard/settings/account");
    allowedPaths.add("/dashboard/settings/notifications");
  }
  if (canEditSchool) {
    allowedPaths.add("/dashboard/settings/school");
    allowedPaths.add("/dashboard/settings/access");
  }
  if (kind === "staff" && can("academics.years.update")) {
    allowedPaths.add("/dashboard/settings/academics");
  }
  if (kind === "staff" && can("parents.manage")) {
    allowedPaths.add("/dashboard/settings/parent-access");
  }
  if (kind === "staff" && !isTeacher && can("grades.settings.manage")) {
    allowedPaths.add("/dashboard/grades/settings");
  }
  const isDashboardRoute = pathname === "/dashboard" || pathname.startsWith("/dashboard/");
  const routeAllowed = pathname === "/dashboard" ||
    allowedPaths.has(pathname) ||
    (pathname.startsWith("/dashboard/accounting/") && allowedPaths.has("/dashboard/accounting"));
  useEffect(() => {
    if (!isDashboardRoute) return;
    if (authStatus === "anonymous") {
      router.replace("/login");
    } else if (authStatus === "authenticated" && !routeAllowed) {
      router.replace("/dashboard");
    }
  }, [authStatus, isDashboardRoute, routeAllowed, router]);
  const navGroups = [
    { label: "Vue générale", items: nav.filter((item) => ["/dashboard", "/dashboard/portal"].includes(item.href)) },
    { label: "Vie scolaire", items: nav.filter((item) => ["students", "enrollments", "teachers", "staff", "parents"].some((key) => item.href === `/dashboard/${key}`)) },
    { label: "Pédagogie", items: nav.filter((item) => ["academic-years", "classes", "subjects", "school-levels", "timetables", "teaching-assignments", "homework", "gradebook", "grades/settings"].some((key) => item.href === `/dashboard/${key}`)) },
    { label: "Suivi & communication", items: nav.filter((item) => ["attendance", "documents", "notifications", "attendance-report", "inbox"].some((key) => item.href === `/dashboard/${key}`)) },
    { label: "Finances", items: nav.filter((item) => item.href.startsWith("/dashboard/accounting") || ["fees", "payments", "finance-report"].some((key) => item.href === `/dashboard/${key}`)) },
    { label: "Administration", items: nav.filter((item) => item.href === "/dashboard/settings") },
  ].filter((group) => group.items.length > 0);
  const schoolProfileHref = canEditSchool ? "/dashboard/settings/school" : "/dashboard";

  const pageTitle = pathname === "/dashboard" ? "Vue d’ensemble" : pathname.startsWith("/dashboard/settings") ? "Configuration" : pathname === "/dashboard/accounting" ? "Comptabilité" : pathname === "/dashboard/gradebook" ? "Cahier de notes" : pathname === "/dashboard/portal" ? "Mon espace" : workspaceModules.find((item) => pathname === `/dashboard/${item.key}`)?.label ?? "Espace scolaire";

  if (isDashboardRoute && authStatus !== "authenticated") {
    return <main className="p-8 text-sm text-slate-600">Vérification de votre session…</main>;
  }
  if (isDashboardRoute && !routeAllowed) {
    return <main className="p-8 text-sm text-slate-600">Redirection vers votre tableau de bord…</main>;
  }

  return <div className="app-shell lg:flex">
    {mobileOpen && <button aria-label="Fermer le menu" onClick={() => setMobileOpen(false)} className="fixed inset-0 z-30 bg-slate-950/40 lg:hidden" />}
    <aside className={`app-sidebar fixed inset-y-0 left-0 z-40 flex w-[min(18rem,85vw)] flex-col border-r shadow-xl transition-[width,transform] duration-200 lg:sticky lg:top-0 lg:h-dvh lg:translate-x-0 lg:shadow-none ${collapsed ? "lg:w-[76px]" : "lg:w-[248px]"} ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`}>
      <div className={`border-b border-white/10 py-5 ${collapsed ? "px-4" : "px-5"}`}><Link href="/dashboard" className={`flex items-center gap-3 ${collapsed ? "lg:justify-center" : ""}`} onClick={() => setMobileOpen(false)}><span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--terracotta)] text-white"><Icon d={paths.building} className="size-5" /></span><span className={collapsed ? "lg:hidden" : ""}><b className="block text-base font-extrabold tracking-tight text-white">OMO ILÉ ÌWÉ</b><span className="mt-0.5 block max-w-48 truncate text-xs text-white/70">{tenant?.name ?? "Espace personnel"}</span></span></Link></div>
      {tenant && kind === "staff" && can("schools.view") && <Link href={schoolProfileHref} onClick={() => setMobileOpen(false)} title={collapsed ? tenant.name : undefined} className={`mx-3 mt-4 flex items-center gap-3 rounded-xl border border-white/10 bg-white/10 p-3 hover:bg-white/15 ${collapsed ? "lg:justify-center lg:px-2" : ""}`}><SchoolLogo src={tenant.logo_url} name={tenant.name} />{!collapsed && <><span className="min-w-0 flex-1"><b className="block truncate text-xs text-white">{tenant.name}</b><span className="mt-0.5 block text-[11px] text-white/70">{canEditSchool ? "Profil de l’établissement" : "Établissement actif"}</span></span>{canEditSchool && <span className="text-[11px] font-semibold text-[var(--mustard)]">Modifier</span>}</>}</Link>}
      <nav aria-label="Navigation principale" className="mt-4 flex-1 space-y-4 overflow-y-auto px-3 pb-5">
        {navGroups.map((group) => <section key={group.label} className="space-y-1"><p className={`px-3 pb-1 pt-1 text-[10px] font-bold uppercase tracking-[.15em] text-[var(--mustard)] ${collapsed ? "lg:hidden" : ""}`}>{group.label}</p>{group.items.map((item) => { const active = item.href === "/dashboard" ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`); return <Link key={item.href} href={item.href} title={collapsed ? item.label : undefined} aria-label={collapsed ? item.label : undefined} onClick={() => setMobileOpen(false)} className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition ${collapsed ? "lg:justify-center lg:px-0" : ""} ${active ? "bg-[var(--mustard)] text-[var(--primary)] shadow-sm" : "text-white/80 hover:bg-white/10 hover:text-white"}`}><Icon d={item.icon} /><span className={`truncate ${collapsed ? "lg:hidden" : ""}`}>{item.label}</span>{active && <span className={`ml-auto size-1.5 rounded-full bg-[var(--terracotta)] ${collapsed ? "lg:hidden" : ""}`} />}</Link>; })}</section>)}
      </nav>
      <div className="border-t border-white/10 p-3"><Link href="/dashboard/settings/account" title={collapsed ? user?.name : undefined} className={`flex items-center gap-3 rounded-xl p-2 hover:bg-white/10 ${collapsed ? "lg:justify-center" : ""}`}><span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white text-xs font-bold text-[var(--primary)]">{avatar(user?.name)}</span><span className={`min-w-0 flex-1 ${collapsed ? "lg:hidden" : ""}`}><b className="block truncate text-sm text-white">{user?.name}</b><span className="block truncate text-xs text-white/65">{user?.email}</span></span></Link><button title={collapsed ? "Se déconnecter" : undefined} onClick={() => void signOut()} className={`mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-xs font-medium text-white/70 hover:bg-white/10 hover:text-white ${collapsed ? "lg:justify-center lg:px-0" : ""}`}><Icon d={paths.logout} className="size-4" /><span className={collapsed ? "lg:hidden" : ""}>Se déconnecter</span></button></div>
    </aside>
    <div className="min-w-0 flex-1">
      <header className="app-header sticky top-0 z-20 flex items-center justify-between border-b px-4 sm:px-7"><div className="flex min-w-0 items-center gap-3"><button aria-label="Ouvrir le menu" onClick={() => setMobileOpen(true)} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"><Icon d={paths.menu} /></button><button aria-label={collapsed ? "Développer la navigation" : "Réduire la navigation"} onClick={() => setCollapsed((value) => !value)} className="hidden rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:inline-flex"><Icon d={paths.menu} /></button><div className="min-w-0"><p className="truncate text-sm font-semibold text-[var(--text)]">{pageTitle}</p><p className="hidden truncate text-xs text-[var(--text-secondary)] sm:block">{tenant?.name ?? "Espace personnel"}</p></div></div>
        <div className="relative flex items-center gap-2 sm:gap-3">{academicYear.data && <span className="hidden items-center gap-2 rounded-full bg-[var(--background-secondary)] px-3 py-2 text-xs font-medium text-[var(--primary)] md:inline-flex"><Icon d={paths.calendar} className="size-4" />{academicYear.data}</span>}{kind === "staff" && can("notifications.view") && <Link href="/dashboard/notifications" aria-label="Voir les annonces" title="Annonces" className="relative rounded-full p-2 text-[var(--primary)] transition hover:bg-[var(--background-secondary)]"><Icon d={paths.bell} /><span className="sr-only">Annonces</span></Link>}{tenant && kind === "staff" && <Link href={schoolProfileHref} className="hidden items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:border-blue-200 hover:text-blue-800 sm:flex"><Icon d={paths.building} className="size-4" /><span className="max-w-36 truncate">{canEditSchool ? "Profil établissement" : tenant.name}</span>{canEditSchool && <Icon d={paths.chevron} className="size-3.5" />}</Link>}
          <button onClick={() => setProfileOpen((value) => !value)} aria-expanded={profileOpen} aria-label="Ouvrir le menu du profil" className="flex items-center gap-2 rounded-full p-1 pr-2 hover:bg-slate-100"><span className="flex size-8 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-900">{avatar(user?.name)}</span><span className="hidden max-w-32 truncate text-xs font-semibold text-slate-700 sm:block">{user?.name}</span><Icon d={ChevronDown} className="size-3.5 text-slate-500" /></button>
          {profileOpen && <><button aria-label="Fermer le menu du profil" className="fixed inset-0 z-20 cursor-default" onClick={() => setProfileOpen(false)} /><div className="absolute right-0 top-12 z-30 w-64 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl"><div className="border-b border-slate-100 px-3 py-3"><b className="block truncate text-sm text-slate-900">{user?.name}</b><span className="mt-1 block truncate text-xs text-slate-500">{user?.email}</span>{tenant && <span className="mt-2 block truncate text-xs font-medium text-blue-800">{tenant.name}</span>}</div>{canEditSchool && <Link href="/dashboard/settings/school" onClick={() => setProfileOpen(false)} className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm text-slate-700 hover:bg-slate-50"><Icon d={paths.building} className="size-4" />Modifier l’établissement</Link>}<Link href="/dashboard/settings/account" onClick={() => setProfileOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm text-slate-700 hover:bg-slate-50"><Icon d={paths.profile} className="size-4" />Mon profil</Link><button onClick={() => void signOut()} className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm text-red-700 hover:bg-red-50"><Icon d={paths.logout} className="size-4" />Se déconnecter</button></div></>}
        </div>
      </header>
      <div className="app-main">{children}</div>
    </div>
  </div>;
}
