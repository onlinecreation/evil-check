# Pourquoi EvilCheck a disparu du Play Store — et comment la faire revenir

Écrit le 17 décembre 2026. Tout ce qui est marqué « vérifié » a été vérifié depuis cette session ;
tout ce qui est marqué « hypothèse » demande une confirmation dans la Play Console, à laquelle je n'ai
pas accès.

---

## 1. Ce qui est établi

| Fait | Comment c'est vérifié |
|---|---|
| La fiche Play de `fr.onlinecreation.evilcheck` renvoie un vrai 404 Google (« Introuvable ») | `GET play.google.com/store/apps/details?id=fr.onlinecreation.evilcheck` → 404, avec `gl=FR` **et** `gl=US`. Une fiche simplement indisponible dans un pays répond 404 dans ce pays seulement ; ici c'est global. |
| Ce n'est pas une panne ni un blocage réseau de mon côté | La même requête sur `com.whatsapp` renvoie 200 et 1,2 Mo de HTML. |
| Le compte développeur est vivant | `play.google.com/store/apps/developer?id=OnlineCreation` répond 200 et liste `fr.onlinecreation.katakana`, mis à jour le **9 août 2026**. Une suspension de compte aurait emporté les deux applications. |
| La politique de confidentialité n'est pas morte | `evilcheck.onlinecreation.pro` et `/fr/2-legal.html` répondent 200. Une URL de politique cassée est un motif de retrait courant — ce n'est pas celui-là. |
| L'app iOS, elle, est bien en ligne | API iTunes : EvilCheck `id6450314477`, version **1.0.0**, publiée le **11 août 2026**, six langues, iOS 16.1 minimum. La mise à jour App Store est donc passée. |
| L'ancien build Android visait l'API 33 | `git show 1631a58:android/variables.gradle` → `targetSdkVersion = 33`, `versionCode 24`. |

## 2. L'hypothèse principale : l'enregistrement du nom de package

Google a introduit en 2026 une obligation nouvelle, dans le cadre de l'**Android developer
verification** : chaque *package* publié sur Play doit être **enregistré** dans la Play Console.
Texte de Google, mot pour mot :

> Effective September 30, 2026, all Play packages must be registered to meet Android developer
> verification requirements. **Apps not registered by Sep 30, 2026 will be removed from Play**
> pursuant to the Play Console Requirements policy.
>
> — <https://support.google.com/googleplay/android-developer/answer/16984799>

Et dans le tableau des échéances (<https://support.google.com/googleplay/android-developer/table/12921780>) :

> […] register any remaining apps you want to continue distributing to **avoid global removal from
> Google Play**.

Pourquoi ça colle avec EvilCheck :

1. **« Global removal »** — exactement ce qu'on observe : 404 sur tous les storefronts, pas une simple
   baisse de visibilité.
2. **L'enregistrement automatique n'a pas couvert tout le monde.** Google dit avoir enregistré 99 %
   des applications automatiquement, selon le nombre d'installations par clé de signature :
   - une clé qui porte plus de 50 % des installations connues → enregistrement prioritaire ;
   - des clés avec **50 installations ou plus** → éligibles ;
   - **moins de 50 installations → « any key can be used on a first-come, first-served basis »**,
     c'est-à-dire pas d'enregistrement automatique acquis : il faut le faire à la main.

   Or le courrier d'Apple disait précisément qu'EvilCheck passait sous un seuil minimal de
   téléchargements. Une app sous les 50 installations Android tombe dans le troisième cas.
3. **Le silence s'explique.** Toujours sur la même page de Google :

   > You will only receive notifications about the registration status of your apps **if you have
   > completed identity verification** in Play Console.

   Si la vérification d'identité du compte n'était pas finalisée au moment des relances (juillet à
   septembre 2026), aucune notification n'est partie. Katakana, mise à jour le 9 août 2026, a pu être
   enregistrée à cette occasion sans que l'autre package suive.

**Ce que ce n'est pas** (écarté avec preuve) : suspension du compte (katakana est en ligne) ; URL de
politique de confidentialité cassée (200) ; restriction par pays (404 en FR et en US) ; niveau d'API
cible insuffisant — c'était vrai (API 33 au lieu de 35 minimum) mais cette règle **masque** une app
aux nouveaux utilisateurs sur Android récent, elle ne supprime pas la fiche ; le compte aurait de
toute façon gardé la page visible. Les tests obligatoires à 20 testeurs ne concernent que les comptes
personnels créés après novembre 2023.

## 3. La vérification qui tranche (2 minutes, dans la Play Console)

Deux écrans, dans cet ordre :

1. **Play Console → page d'accueil.** Une bannière au-dessus de la liste des applications annonce
   l'état d'enregistrement. Puis **Android developer verification** (dans le menu du compte) : la page
   liste chaque application et son statut d'enregistrement. Cherche `fr.onlinecreation.evilcheck` —
   s'il apparaît en *draft* / non enregistré, le diagnostic est confirmé.
2. **Play Console → EvilCheck → Politique (Policy) → Statut de l'application.** S'il y a eu un retrait
   administratif, le motif et la date y sont écrits noir sur blanc, avec un bouton d'appel
   (*Appeal* / *Faire appel*).

Si l'écran 2 affiche un motif **différent** (contenu, Data safety, propriété intellectuelle,
inactivité du compte…), dis-le-moi : la suite change, et la correction aussi.

## 4. La procédure de retour

### a. Débloquer le compte et le package

1. **Manage account → Account details** : vérifier que la vérification d'identité est bien terminée.
   Tant qu'elle ne l'est pas, rien d'autre n'avance et aucune notification n'arrive.
2. **Android developer verification → l'app EvilCheck → Add key** : sélectionner le certificat public
   de l'app. Si tu as laissé Google signer l'app (Play App Signing), la clé proposée est la bonne.
3. Si Play demande l'étape *Sign and upload an APK* : la Console fournit un **fichier d'attestation à
   déposer dans le dossier `assets/` d'un APK**, qu'il faut signer et téléverser. Pour ce projet le
   dossier est `android/app/src/main/assets/` (créé par `npx cap sync android`). Donc :

   ```bash
   npm install && npm run sync
   cp <le-fichier-fourni-par-la-console> android/app/src/main/assets/
   cd android && ./gradlew assembleRelease     # APK signé avec ta clé de upload
   ```

   Google précise : *« You do not need to upload the actual APK »* à destination des utilisateurs —
   ce téléversement sert uniquement à prouver que tu détiens la clé. Un mail confirme l'enregistrement.
4. Une fois le package enregistré, **faire appel** du retrait depuis l'écran Policy, en indiquant que
   l'enregistrement est fait. Si Play propose à la place de republier directement, c'est encore plus
   simple.

### b. Republier avec le build de 2026

La version qui est dans ce dépôt est déjà conforme aux exigences actuelles :

- `targetSdkVersion = 36` et `compileSdkVersion = 36` (`android/variables.gradle`) — au-dessus du
  minimum API 35 pour les apps existantes et conforme à l'API 36 exigée des mises à jour depuis le
  31 août 2026.
- `versionCode 100` / `versionName 1.0.0` (`android/app/build.gradle`) — supérieur au `24` publié en
  2023, donc acceptable comme mise à jour.
- Permission `CAMERA` seule, avec `android.hardware.camera` déclarée `required="false"`.

```bash
npm install && npm run verify && npm run sync
cd android && ./gradlew bundleRelease     # app/build/outputs/bundle/release/app-release.aab
```

Puis les déclarations de la Console : voir `store/RELEASE.md` § 5, **qui a été corrigé** (voir ci-dessous).

## 5. Ce que j'ai corrigé dans le dépôt à cette occasion

En relisant le dossier Play, j'ai trouvé une erreur de ma part qui aurait pu provoquer un *second*
retrait, pour fausse déclaration dans la section **Data safety** cette fois.

`store/RELEASE.md` te disait de déclarer « aucune donnée collectée ». C'est faux depuis qu'on est
passé au scanner ML Kit. La documentation de Google est explicite :

> ML Kit Android SDKs collect device information, app information, performance metrics, and other
> data for diagnostics and usage analytics. […] as the app developer, you are solely responsible for
> […] Google Play's Data safety section form.
>
> — <https://developers.google.com/ml-kit/android-data-disclosure>

Il n'existe pas d'option documentée pour désactiver cette remontée. Donc :

- `store/RELEASE.md` § 5 : la déclaration Data safety est réécrite avec les bonnes cases à cocher.
- `store/privacy/{fr,en}.html` : une vraie politique de confidentialité, cohérente avec cette
  déclaration, prête à publier sur `evilcheck.onlinecreation.pro`. La page actuelle
  (`/fr/2-legal.html`) sont des mentions légales qui affirment « This app does not store nor send any
  data about the user » — ce n'est plus exact (historique et cache locaux, code-barres envoyé à Open
  Food Facts, diagnostics ML Kit) et une politique en contradiction avec le formulaire Data safety est
  elle-même un motif de retrait.
- `store/listings/*.md` : la phrase « la seule chose qu'EvilCheck transmet, c'est le code-barres » est
  nuancée dans les quatre langues, pour que la fiche, la politique et le formulaire disent la même
  chose.

## 6. Ce que je ne peux pas faire d'ici

Je n'ai pas accès à la Play Console, et les actions qui comptent (enregistrer le package, faire appel,
republier) sont des actions sortantes sur ton compte : elles te reviennent. Ce qui m'aiderait, si tu
veux que j'aille plus loin : le texte exact de l'écran **Policy → App status** d'EvilCheck, et le
statut affiché sur la page **Android developer verification**. Avec ça, je confirme ou j'infirme le
diagnostic ci-dessus en une minute.
