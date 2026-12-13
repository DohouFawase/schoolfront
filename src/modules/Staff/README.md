# Personnel administratif

Ce module gère les profils des employés non enseignants d’un établissement. Les comptes utilisateurs et leurs adhésions restent gérés par les modules Identité et Établissements ; ce module conserve uniquement les informations professionnelles propres au personnel.

La liste et le formulaire sont rendus par l’espace de travail partagé (`WorkspaceResource`). La configuration du module est `staff.workspace.ts` et utilise les routes école `GET/POST /staff` et `GET/PATCH/DELETE /staff/{id}`.

Les droits sont séparés : `staff.view` pour consulter, `staff.create` pour créer, `staff.update` pour modifier et `staff.manage` pour désactiver un profil.
