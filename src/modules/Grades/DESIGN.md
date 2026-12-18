# Cahier de notes — décisions UI

## Périmètre

La refonte concerne uniquement la présentation du cahier des notes. Les routes API, permissions, règles de publication, barèmes et calculs existants restent inchangés. Le cahier continue d’afficher une évaluation à la fois : le backend enregistre les notes par évaluation.

## Repères pédagogiques consultés

- Au secondaire général, l’arrêté béninois du 6 mai 2024 distingue les évaluations diagnostique, formative, sommative et certificative. Il mentionne des interrogations/EPE et des devoirs surveillés ou productions scolaires, et encadre les moyennes selon la période et les coefficients. L’interface conserve donc des évaluations configurables au lieu d’imposer quatre interrogations et une composition à toutes les classes.
- Pour le primaire, la circulaire du MEMP sur l’évaluation des apprentissages met l’accent sur l’approche par compétences, l’évaluation formative et l’identification des difficultés. Cela justifie une observation facultative par élève et l’absence d’un classement automatique ajouté à cet écran.
- Les pratiques ne sont pas uniformes entre cycles et établissements. Les types, barèmes, coefficients et périodes existants restent donc pilotés par la configuration de l’école.

## Décisions d’interface

- Les sélecteurs classe, période et évaluation sont regroupés au début pour rappeler les repères du cahier papier.
- Le tableau met en avant numéro, matricule, nom, note, situation et observation. La recherche réduit rapidement la liste d’élèves.
- Les états distinguent les notes à saisir, les saisies modifiées et celles déjà enregistrées. Le bouton d’enregistrement indique le nombre de lignes modifiées.
- Le tableau reprend l’en-tête bleu foncé de la maquette et présente la moyenne de période et le rang général fournis par l’API. Ces valeurs restent celles du classement général de la classe, car l’API ne fournit pas ici la moyenne par matière.
- La saisie reste directe dans le tableau, avec défilement horizontal sur petit écran.
- La création et publication d’une évaluation conservent les formulaires et actions existants.

## Limites conservées

La page travaille sur une évaluation sélectionnée, et non sur plusieurs colonnes d’interrogations/compositions à la fois. Les moyennes et rangs ne sont pas recalculés dans le navigateur : ils dépendent des règles et données métier déjà gérées par le backend. L’API utilisée sur cette page expose la moyenne générale de période; elle ne fournit pas la moyenne par matière visible dans la maquette. L’export et la sauvegarde locale hors connexion ne sont pas ajoutés dans cette présentation.

## Sources

- [Arrêté n° 089/MESTFP du 6 mai 2024, articles 51 à 59](https://africaho.bj/wp-content/uploads/2024/10/arrete-089-mestfp-du-6.5_2024-1.pdf#page=12)
- [Circulaire n° 1315/MEMP/DC/SGM/D-INFRE/SP sur l’évaluation des apprentissages scolaires](https://infre-benin.org/repertoire-download.html?file=files%2FINFRE%2Fbiblio%2FNote+circulaire+portant+instructions+%C3%A0+l%27%C3%A9valuation+des+apprentissages+scolaires+%281%29.pdf)
