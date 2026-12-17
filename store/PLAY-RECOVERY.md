# Pourquoi EvilCheck a disparu du Play Store — et comment la faire revenir

Mis à jour le 17 décembre 2026, après lecture directe de la Play Console. Une première version de ce
fichier attribuait la disparition à un nom de package non enregistré : **c'était faux**, la Console le
dément (voir § 2).

> **État au 17 décembre 2026 : envoyé pour examen.** La release 100 (1.0.0), la fiche EN/FR,
> la disponibilité « Publiée » et la nouvelle URL de confidentialité
> (`https://evilcheck.onlc.fr/en/3-privacy.html`, en ligne avec le texte de `store/privacy/site/`)
> sont parties ensemble. Le formulaire Sécurité des données a été rempli selon `RELEASE.md` § 5.
> L'examen prend en général moins de sept jours.

---

## 1. La cause : l'app a été dépubliée depuis le compte, pas retirée par Google

| Écran de la Play Console | Ce qu'il affiche |
|---|---|
| **Gérer le compte → Journal d'activité** (mars 2026) | *EvilCheck — Paramètres avancés — État de la publication*, modifié le **20 mars 2026 à 15:20** par le compte propriétaire. Modification apportée : **« Non publiée »**. |
| **Accueil** (liste des applis) | EvilCheck : **« Non publiée »**, dernière mise à jour le 20 mars 2026. Ce n'est pas l'état « Supprimé par Google », qui existe et s'affiche pour une autre appli du compte. |
| **EvilCheck → Tester et publier → Paramètres avancés → Disponibilité de l'application** | Option cochée : **« Non publiée »** — *les nouveaux utilisateurs ne peuvent pas trouver ni installer votre application*. D'où le 404 de la fiche publique. |
| **EvilCheck → Tableau de bord** | Canal Production « Actif », 177 pays, 0 appareil actif. La release en production est toujours `24 (0.2.4)`, du 15 juin 2023. |

Le même jour, le compte publiait des mises à jour de Fydlty : la dépublication d'EvilCheck est soit un
ménage volontaire oublié depuis, soit une fausse manipulation.

## 2. Ce qui est écarté, avec preuve

- **Nom de package non enregistré** (échéance Android developer verification du 30 septembre 2026) :
  *Gérer le compte → Validation des développeurs Android* liste `fr.onlinecreation.evilcheck` comme
  **Enregistrée** depuis le **5 mars 2026**, avec une clé.
- **Retrait pour non-respect des règles** : *Conformité aux règles* ne mentionne aucun retrait ni
  suspension, seulement les deux problèmes de niveau d'API ci-dessous.
- **Suspension du compte** : les autres applis du compte sont en production et se mettent à jour.

## 3. Ce que Google reproche quand même (sans retrait)

*EvilCheck → Conformité aux règles* signale deux problèmes, tous deux dus au build de 2023
(`targetSdkVersion = 33`) :

| Problème | Conséquence |
|---|---|
| L'appli doit cibler Android 14 (API 34) ou plus | **Disponibilité réduite depuis le 1er novembre 2025** : invisible pour les nouveaux utilisateurs sur les versions récentes d'Android. |
| L'appli doit cibler Android 15 (API 35) ou plus | Appliqué le 31 août 2025 : **toute mise à jour qui ne cible pas l'API 35 sera refusée**. |

Conséquence pratique : repasser simplement l'app en « Publiée » ramènerait le build 0.2.4, invisible
pour la plupart des téléphones actuels. Il faut publier le build 1.0.0 en même temps.

## 4. La procédure de retour

Le build de ce dépôt règle les deux problèmes ci-dessus :

- `targetSdkVersion = 36` et `compileSdkVersion = 36` (`android/variables.gradle`) ;
- `versionCode 100` / `versionName 1.0.0` (`android/app/build.gradle`), supérieur au `24` en ligne ;
- permission `CAMERA` seule, avec `android.hardware.camera` déclarée `required="false"`.

1. **Construire l'app bundle**

   ```bash
   npm install && npm run verify && npm run sync
   cd android && ./gradlew bundleRelease     # app/build/outputs/bundle/release/app-release.aab
   ```

2. **Mettre à jour les déclarations** sur la page *Contenu de l'application* de la Console : la section **Data safety** et l'URL de la **politique de confidentialité**, avec
   les réponses de `store/RELEASE.md` § 5 (voir § 5 ci-dessous pour la raison).
3. **Créer une release de production** avec `app-release.aab` (*Tester et publier → Production →
   Créer une release*), avec les notes de version de `store/listings/`.
4. **Repasser l'app en « Publiée »** : *Tester et publier → Paramètres avancés → Disponibilité de
   l'application → Publiée → Enregistrer*.
5. **Envoyer pour examen** depuis *Vue d'ensemble de la publication*. La publication gérée est
   désactivée sur cette appli : les modifications partent en ligne dès qu'elles sont approuvées.

Une fois l'examen passé, la fiche `play.google.com/store/apps/details?id=fr.onlinecreation.evilcheck`
doit de nouveau répondre.

## 5. Corrections faites dans le dépôt à cette occasion

Elles restent valables, indépendamment de la cause de la dépublication.

`store/RELEASE.md` disait de déclarer « aucune donnée collectée » en Data safety. C'est faux depuis le
passage au scanner ML Kit, comme l'indique la documentation de Google :

> ML Kit Android SDKs collect device information, app information, performance metrics, and other
> data for diagnostics and usage analytics.
>
> — <https://developers.google.com/ml-kit/android-data-disclosure>

Aucune option documentée ne permet de désactiver cette remontée, et Play impute à l'app ce que collecte
un SDK. Une déclaration inexacte peut à elle seule entraîner un retrait. Donc :

- `store/RELEASE.md` § 5 : la déclaration Data safety est réécrite, catégorie par catégorie, et la
  réponse *App privacy* d'App Store Connect est corrigée de la même façon (Diagnostics, non liés à
  l'utilisateur).
- `store/privacy/{fr,en}.html` : une vraie politique de confidentialité, cohérente avec ces
  déclarations, prête à publier. L'URL que la Console déclare aujourd'hui
  (`https://evilcheck.onlc.fr/en/2-legal.html`, vérifiée le 17 décembre 2026) est une page de mentions
  légales qui affirme « This app does not store nor send any data about the user », ce qui n'est plus
  exact. **Fait le 17 décembre 2026** : la politique réécrite (`store/privacy/site/{en,fr}.html`)
  est en ligne sur `/en/3-privacy.html` et `/fr/3-privacy.html`, et la Console pointe sur la version
  anglaise.
- `store/listings/*.md` : la phrase « la seule chose qu'EvilCheck transmet, c'est le code-barres » est
  nuancée dans les quatre langues, pour que la fiche, la politique et le formulaire disent la même
  chose.
