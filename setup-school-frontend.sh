```bash
#!/usr/bin/env bash

#
# setup-school-frontend.sh
# Architecture Frontend SaaS School Management
# Compatible avec :
# - Next.js App Router : app/
# - Next.js App Router : src/app/
#
# Usage:
# chmod +x setup-school-frontend.sh
# ./setup-school-frontend.sh
# ./setup-school-frontend.sh --install-packages
#

set -Eeuo pipefail

PROJECT_ROOT="$(pwd)"
INSTALL_PACKAGES=false

for arg in "$@"; do
    case "$arg" in
        --install-packages)
            INSTALL_PACKAGES=true
            ;;
        -h|--help)
            echo "Usage: ./setup-school-frontend.sh [--install-packages]"
            exit 0
            ;;
        *)
            echo "Option inconnue: $arg"
            exit 1
            ;;
    esac
done

# --------------------------------------------------
# 1. Vérifications
# --------------------------------------------------

if [[ ! -f "$PROJECT_ROOT/package.json" ]]; then
    echo "Erreur : package.json introuvable."
    echo "Lance ce script depuis la racine du projet."
    exit 1
fi

if ! command -v node >/dev/null 2>&1; then
    echo "Erreur : Node.js est requis."
    exit 1
fi

if [[ -d "$PROJECT_ROOT/src/app" ]]; then
    APP_ROOT="src/app"
elif [[ -d "$PROJECT_ROOT/app" ]]; then
    APP_ROOT="app"
else
    echo "Erreur : aucun dossier app/ ou src/app/ trouvé."
    exit 1
fi

echo "=============================================="
echo " SCHOOL FRONTEND ARCHITECTURE"
echo "=============================================="
echo "Projet : $PROJECT_ROOT"
echo "App Router : $APP_ROOT"
echo

# --------------------------------------------------
# 2. Helpers
# --------------------------------------------------

create_dir() {
    mkdir -p "$1"
}

create_file() {
    local file="$1"
    local content="$2"

    mkdir -p "$(dirname "$file")"

    if [[ ! -f "$file" ]]; then
        printf '%s\n' "$content" > "$file"
        echo "  + $file"
    else
        echo "  = Conservé : $file"
    fi
}

# --------------------------------------------------
# 3. Racine source
# --------------------------------------------------

if [[ "$APP_ROOT" == "src/app" ]]; then
    SRC="src"
else
    SRC="src"
fi

mkdir -p "$SRC"

# --------------------------------------------------
# 4. Modules métier
# --------------------------------------------------

MODULES=(
    Identity
    Schools
    Students
    Parents
    Teachers
    Staff
    Academics
    Classes
    Subjects
    Enrollments
    Grades
    Attendance
    Finance
    Timetables
    Homework
    Documents
    Notifications
    Reports
)

UNIVERSITY_MODULES=(
    Faculties
    Departments
    Programs
    Levels
    Semesters
    UE
    ECUE
    Registrations
    Evaluations
    Results
    Juries
    Transcripts
    Internships
    Dissertations
    Degrees
)

create_module() {
    local module="$1"
    local path="$SRC/modules/$module"

    mkdir -p \
        "$path/Components" \
        "$path/Hooks" \
        "$path/Services" \
        "$path/Queries" \
        "$path/Mutations" \
        "$path/DTOs" \
        "$path/Types" \
        "$path/Schemas" \
        "$path/Enums" \
        "$path/Utils" \
        "$path/Tests"

    create_file "$path/index.ts" \
"/**
 * $module Module
 *
 * Point d'entrée public du module.
 * Exporter ici uniquement les éléments nécessaires.
 */"

    create_file "$path/README.md" \
"# Module $module

## Responsabilité
Décrire la responsabilité métier du module.

## Components
Composants React.

## Hooks
Hooks React.

## Services
Communication avec Laravel.

## Queries
Requêtes TanStack Query.

## Mutations
Création, modification et suppression.

## DTOs et Types
Structures des données.

## Schemas
Validation Zod.

## Enums
Énumérations métier.

## Tests
Tests unitaires et intégration."
}

echo "==> Création des modules scolaires..."

for module in "${MODULES[@]}"; do
    create_module "$module"
done

echo "==> Création des modules universitaires..."

for module in "${UNIVERSITY_MODULES[@]}"; do
    create_module "University/$module"
done

# --------------------------------------------------
# 5. Infrastructure transversale
# --------------------------------------------------

DIRECTORIES=(
    components/ui
    components/forms
    components/tables
    components/dialogs
    components/layouts
    components/navigation
    components/feedback
    core/API
    core/Auth
    core/Permissions
    core/Tenancy
    core/Config
    core/Constants
    core/Errors
    core/Storage
    core/Utils
    store/slices
    providers
    hooks
    types
    schemas
    styles
)

echo "==> Création des dossiers transversaux..."

for dir in "${DIRECTORIES[@]}"; do
    create_dir "$SRC/$dir"
done

# --------------------------------------------------
# 6. Routes publiques
# --------------------------------------------------

PUBLIC_ROUTES=(
    login
    forgot-password
    reset-password
)

DASHBOARD_ROUTES=(
    dashboard
    students
    parents
    teachers
    staff
    academics
    classes
    subjects
    enrollments
    grades
    attendance
    finance
    timetables
    homework
    documents
    reports
    notifications
    settings
)

echo "==> Création des routes..."

create_dir "$APP_ROOT/(public)"
create_dir "$APP_ROOT/(dashboard)"

for route in "${PUBLIC_ROUTES[@]}"; do
    create_dir "$APP_ROOT/(public)/$route"
done

for route in "${DASHBOARD_ROUTES[@]}"; do
    create_dir "$APP_ROOT/(dashboard)/$route"
done

create_dir "$APP_ROOT/(dashboard)/university"

for route in "${UNIVERSITY_MODULES[@]}"; do
    create_dir "$APP_ROOT/(dashboard)/university/${route,,}"
done

# --------------------------------------------------
# 7. API Laravel
# --------------------------------------------------

API_DIR="$SRC/core/API"

create_file "$API_DIR/client.ts" \
"/**
 * Axios HTTP client.
 * Configuration centralisée de Laravel API.
 */"

create_file "$API_DIR/endpoints.ts" \
"/** Centralisation des endpoints API. */"

create_file "$API_DIR/interceptors.ts" \
"/** Intercepteurs HTTP et gestion des erreurs. */"

create_file "$API_DIR/api.types.ts" \
"/** Types génériques des réponses API. */"

create_file "$API_DIR/api-error.ts" \
"/** Gestion des erreurs API. */"

# --------------------------------------------------
# 8. Authentification
# --------------------------------------------------

AUTH_DIR="$SRC/core/Auth"

create_file "$AUTH_DIR/auth.service.ts" \
"/** Services d'authentification Laravel. */"

create_file "$AUTH_DIR/auth.types.ts" \
"/** Types utilisateur et authentification. */"

create_file "$AUTH_DIR/auth.config.ts" \
"/** Configuration de l'authentification. */"

# --------------------------------------------------
# 9. Multi-tenancy
# --------------------------------------------------

TENANCY_DIR="$SRC/core/Tenancy"

create_file "$TENANCY_DIR/tenant.service.ts" \
"/** Gestion des établissements. */"

create_file "$TENANCY_DIR/tenant.types.ts" \
"/** Types des établissements. */"

create_file "$TENANCY_DIR/tenant-context.tsx" \
"/** Contexte React de l'établissement actif. */"

create_file "$TENANCY_DIR/tenant-storage.ts" \
"/** Persistance du tenant actif. */"

# --------------------------------------------------
# 10. Permissions
# --------------------------------------------------

PERMISSION_DIR="$SRC/core/Permissions"

create_file "$PERMISSION_DIR/permission.service.ts" \
"/** Gestion des permissions. */"

create_file "$PERMISSION_DIR/permission.types.ts" \
"/** Types des permissions. */"

create_file "$PERMISSION_DIR/permission-guard.tsx" \
"/** Protection des composants selon les permissions. */"

create_file "$PERMISSION_DIR/use-permission.ts" \
"/** Hook de vérification des permissions. */"

# --------------------------------------------------
# 11. Redux Toolkit
# --------------------------------------------------

STORE="$SRC/store"

create_file "$STORE/index.ts" \
"/** Configuration du Redux Store. */"

create_file "$STORE/provider.tsx" \
"/** Provider Redux. */"

create_file "$STORE/hooks.ts" \
"/** Hooks Redux typés. */"

create_file "$STORE/slices/auth.slice.ts" \
"/** État global de l'authentification. */"

create_file "$STORE/slices/tenant.slice.ts" \
"/** État de l'établissement actif. */"

create_file "$STORE/slices/ui.slice.ts" \
"/** État global de l'interface. */"

create_file "$STORE/slices/preferences.slice.ts" \
"/** Préférences utilisateur. */"

# --------------------------------------------------
# 12. Providers
# --------------------------------------------------

PROVIDERS="$SRC/providers"

create_file "$PROVIDERS/app-providers.tsx" \
"/** Providers globaux de l'application. */"

create_file "$PROVIDERS/query-provider.tsx" \
"/** Provider TanStack Query. */"

create_file "$PROVIDERS/redux-provider.tsx" \
"/** Provider Redux Toolkit. */"

# --------------------------------------------------
# 13. Variables environnementales
# --------------------------------------------------

create_file ".env.example" \
'NEXT_PUBLIC_APP_NAME="School Platform"
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000/api/v1
NEXT_PUBLIC_APP_URL=http://localhost:3000'

# --------------------------------------------------
# 14. Tests et documentation
# --------------------------------------------------

mkdir -p \
    tests/Unit \
    tests/Integration \
    tests/E2E \
    docs/architecture

create_file "docs/architecture/README.md" \
"# Architecture Frontend

## Stack
- Next.js App Router
- React
- TypeScript
- Tailwind CSS
- shadcn/ui
- Redux Toolkit
- TanStack Query
- Axios
- React Hook Form
- Zod
- TanStack Table
- Vitest
- Playwright

## Architecture

Les fonctionnalités sont organisées par modules métier.

## API

Tous les appels HTTP passent par src/core/API.

Les composants ne doivent pas effectuer directement les appels HTTP.

## State Management

Redux Toolkit :
- Authentification.
- Établissement actif.
- Préférences.
- Interface.

TanStack Query :
- Données serveur.
- Cache.
- Pagination.
- Filtres.
- Mutations.

## Multi-tenancy

Laravel reste la source de vérité pour l'isolation des données.

Le frontend gère le contexte de l'établissement actif.

## Permissions

Les permissions sont contrôlées par Laravel.
Le frontend adapte les interfaces selon les droits.

## Convention

- PascalCase : composants.
- camelCase : fonctions.
- kebab-case : fichiers utilitaires.
- Types explicites.
- Validation Zod.
- Pas de logique métier complexe dans les composants."

# --------------------------------------------------
# 15. Installation des packages
# --------------------------------------------------

if [[ "$INSTALL_PACKAGES" == true ]]; then

    if command -v pnpm >/dev/null 2>&1; then
        PM="pnpm"
    elif command -v npm >/dev/null 2>&1; then
        PM="npm"
    else
        echo "Erreur : pnpm ou npm requis."
        exit 1
    fi

    echo "==> Installation avec $PM..."

    "$PM" add \
        @reduxjs/toolkit \
        react-redux \
        @tanstack/react-query \
        axios \
        react-hook-form \
        zod \
        @hookform/resolvers \
        @tanstack/react-table \
        recharts \
        lucide-react \
        date-fns \
        clsx \
        tailwind-merge \
        class-variance-authority \
        sonner

    "$PM" add -D \
        vitest \
        @testing-library/react \
        @testing-library/jest-dom \
        @testing-library/user-event \
        jsdom \
        @playwright/test

fi

# --------------------------------------------------
# 16. Résumé
# --------------------------------------------------

echo
echo "=============================================="
echo " ARCHITECTURE CRÉÉE AVEC SUCCÈS"
echo "=============================================="

echo "App Router : $APP_ROOT"
echo "Modules scolaires : ${#MODULES[@]}"
echo "Modules universitaires : ${#UNIVERSITY_MODULES[@]}"
echo "Source : $SRC"

echo
echo "Prochaines étapes :"
echo "1. Configurer Axios."
echo "2. Configurer Laravel Sanctum."
echo "3. Configurer Redux Toolkit."
echo "4. Configurer TanStack Query."
echo "5. Connecter les modules aux endpoints Laravel."
echo "6. Tester les parcours métier."

echo
echo "Aucune modification du backend Laravel."
```
