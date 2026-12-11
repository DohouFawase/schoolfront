# Architecture Frontend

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
- Pas de logique métier complexe dans les composants.
