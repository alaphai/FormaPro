# FormaPro

Application web de **gestion des formations et des compétences** : collaborateurs, compétences,
formations, évaluations, inscriptions, présences et certificats.

| Partie | Technologies |
|---|---|
| Interface (`frontend/`) | Angular 19, TypeScript strict, formulaires réactifs, aucune bibliothèque d'interface externe |
| API (`backend/`) | Java 21, Spring Boot 3.4, Spring Security (JWT), Bean Validation |
| Base de données | MongoDB (locale pour le développement, Atlas pour la production) |

## Fonctionnalités

- **7 modules** avec recherche, tri par colonne, pagination, export CSV, création, modification et suppression avec confirmation.
- **Tableau de bord** : indicateurs, taux d'achèvement, répartition par département et par statut, prochaines formations, compétences à renforcer.
- **Règles métier** vérifiées par le serveur : e-mail et compétence uniques, capacité des formations respectée, références valides, suppression refusée si l'élément est encore utilisé, numéro de certificat généré automatiquement.
- **Comptes et droits** : trois rôles, gestion des utilisateurs, changement de mot de passe.
- **Interface** en français, adaptée au téléphone et à la tablette, avec des messages d'erreur précis par champ.

### Rôles

| Rôle | Consulter | Créer, modifier, supprimer | Gérer les comptes |
|---|:-:|:-:|:-:|
| `EMPLOYEE` (lecture seule) | oui | non | non |
| `MANAGER` (gestionnaire) | oui | oui | non |
| `ADMIN` (administrateur) | oui | oui | oui |

## Démarrage en local (Windows)

Prérequis : **JDK 21**, **Maven 3.9+**, **Node.js 20 ou plus récent**, **MongoDB Community Server** démarré
(service Windows, port `27017`). MongoDB Compass est pratique pour voir les données.

### 1. API

```powershell
cd backend
copy .env.example .env      # facultatif en local : des valeurs par défaut existent
mvn spring-boot:run
```

Au premier démarrage, la base `forma_pro` est créée et un administrateur est ajouté.
Vérification : <http://localhost:8080/api/health> doit répondre `{"status":"UP"}`.

### 2. Interface

```powershell
cd frontend
npm install
npm start
```

Ouvrez <http://localhost:4200>.

**Premier accès (développement uniquement)** : `admin@entreprise.local` / `ChangeMe123!`.
Changez ce mot de passe dès la connexion (menu « Mon compte »), ou fixez `ADMIN_EMAIL` et
`ADMIN_PASSWORD` dans `backend/.env` **avant** le premier démarrage.

### Reprendre les données de l'ancienne base `gestion_formations`

La base s'appelle désormais `forma_pro`. Pour copier vos données existantes :

```powershell
mongodump --uri="mongodb://localhost:27017" --db=gestion_formations --out=C:\dump
mongorestore --uri="mongodb://localhost:27017" --nsFrom="gestion_formations.*" --nsTo="forma_pro.*" C:\dump
```

Autre possibilité : garder l'ancienne base en mettant `MONGODB_URI=mongodb://localhost:27017/gestion_formations`
dans `backend/.env`. Les anciennes fiches dont le statut était saisi librement (par exemple « Actif »)
devront recevoir un statut valide lors de leur prochaine modification.

## Variables d'environnement de l'API

| Variable | Rôle | Local | Production |
|---|---|---|---|
| `MONGODB_URI` | Lien MongoDB | `mongodb://localhost:27017/forma_pro` | **obligatoire** (Atlas) |
| `JWT_SECRET` | Clé de signature des jetons (32 caractères minimum) | valeur de développement | **obligatoire** |
| `CORS_ALLOWED_ORIGINS` | Adresses du site autorisées, séparées par des virgules | `http://localhost:4200` | **obligatoire** |
| `ADMIN_EMAIL`, `ADMIN_NAME` | Premier administrateur | valeurs par défaut | recommandé |
| `ADMIN_PASSWORD` | Mot de passe du premier administrateur | `ChangeMe123!` | **obligatoire** |
| `JWT_EXPIRATION_MS` | Durée d'une session | 8 heures | 8 heures |
| `PORT` | Port HTTP | 8080 | fourni par l'hébergeur |

En production (`SPRING_PROFILES_ACTIVE=prod`, déjà défini dans le `Dockerfile`), l'API **refuse de démarrer**
si une variable obligatoire manque : aucun secret par défaut n'est utilisé.

Côté interface, `API_URL` (adresse de l'API se terminant par `/api`) est lue au moment du build de production.

## Sécurité

- Mots de passe hachés avec BCrypt ; politique de 10 caractères minimum avec lettre et chiffre.
- Jetons JWT signés ; les rôles sont relus en base à chaque requête (un compte désactivé est bloqué immédiatement).
- Blocage temporaire après 5 échecs de connexion en 15 minutes.
- Données de formulaire validées et nettoyées côté serveur : seuls les champs connus sont enregistrés.
- CORS limité aux adresses déclarées ; réponses d'erreur uniformes (401, 403, 404, 409, 400 avec détail par champ).
- Aucun identifiant n'est affiché sur la page de connexion.
- Le jeton de session est conservé dans le navigateur (`localStorage`) : le site ne doit contenir aucune faille d'injection de script.

## API

Toutes les routes sont sous `/api` et demandent `Authorization: Bearer <jeton>` sauf `login` et `health`.

| Méthode | Route | Droit |
|---|---|---|
| `POST` | `/auth/login` | public |
| `GET` | `/auth/me` | connecté |
| `POST` | `/auth/change-password` | connecté |
| `GET` | `/dashboard` | connecté |
| `GET` | `/{module}` et `/{module}/{id}` | connecté |
| `POST`, `PUT`, `DELETE` | `/{module}` et `/{module}/{id}` | `ADMIN` ou `MANAGER` |
| `GET`, `POST`, `PUT`, `DELETE` | `/users` | `ADMIN` |
| `GET` | `/health` | public |

Modules : `employees`, `skills`, `trainings`, `evaluations`, `enrollments`, `attendances`, `certificates`.

## Tests

```powershell
cd backend
mvn test            # tests unitaires (aucune base de données nécessaire)

cd ..\frontend
npm run build:dev   # compilation stricte de l'interface
```

## Déploiement sur Render

Le fichier `render.yaml` décrit l'API (Docker) et le site (statique). Dans Render : **New + → Blueprint**,
choisissez le dépôt, puis renseignez :

1. `MONGODB_URI` : lien MongoDB Atlas terminé par `/forma_pro` avant le `?`. Autorisez Render dans *Network Access* d'Atlas.
2. `ADMIN_EMAIL` et `ADMIN_PASSWORD`.
3. Après le premier déploiement : `CORS_ALLOWED_ORIGINS` = adresse du site (sans `/` final) et `API_URL` du site = adresse de l'API suivie de `/api`, puis redéployez le site.

L'offre gratuite met le service en veille après un moment d'inactivité : la première requête peut prendre environ une minute.

## Dépannage

| Symptôme | Cause probable |
|---|---|
| « Serveur injoignable » | L'API n'est pas démarrée, ou `API_URL` / `apiUrl` pointe vers une mauvaise adresse |
| Erreur CORS dans la console | L'adresse du site n'est pas dans `CORS_ALLOWED_ORIGINS` (modifier puis redémarrer l'API) |
| L'API s'arrête avec `MongoTimeoutException` | MongoDB n'est pas démarré, ou le lien `MONGODB_URI` est incorrect |
| Retour à la page de connexion | La session a expiré (8 heures) ou le compte a été désactivé |
| « Trop de tentatives » | 5 échecs de connexion : patientez 15 minutes |
| Port 8080 occupé | Définir `PORT=8081` dans `backend/.env` et adapter `apiUrl` dans `frontend/src/environments/environment.ts` |

## Structure

```
forma_pro/
├── backend/            API Spring Boot (controller, service, security, model, config)
│   ├── Dockerfile
│   └── src/test        tests unitaires
├── frontend/           Interface Angular (core, pages, shared)
├── render.yaml         Déploiement Render
└── README.md
```
