# Guide de déploiement — pos.senservicestechnology.com

Ce projet implémente le portail e-commerce PWA **SenServices Technology — Boutique Caisse Enregistreuse** avec **Next.js (App Router, TypeScript)**, **Tailwind CSS**, **Firebase (Firestore, Auth, Storage, Analytics)** et **Vercel**.

---

## 1. Configuration Firebase (`caissenregistreuse`)

1. Dans la console Firebase, vérifiez que **Firestore Database**, **Authentication (Email/Mot de passe)** et **Storage** sont activés.
2. Déployez les règles de sécurité strictes et index fournis :
   ```bash
   npx firebase-tools login
   npx firebase-tools use caissenregistreuse
   npx firebase-tools deploy --only firestore:rules,firestore:indexes
   ```
3. Créez le premier compte **Super Admin** :
   - Dans *Authentication → Users → Add user*, créez votre compte (ex. `admin@senservicestechnology.online`).
   - Copiez son `UID`.
   - Dans *Firestore Database → users → Document ID = `<UID>`*, ajoutez :
     ```json
     {
       "email": "admin@senservicestechnology.online",
       "displayName": "Super Admin SenServices",
       "role": "super_admin",
       "isActive": true
     }
     ```
4. Connectez-vous sur `/admin`, puis cliquez sur **« Initialiser Firestore avec les données par défaut »** pour peupler les collections `settings`, `categories`, `products` et `packs`.

---

## 2. Variables d'environnement sur Vercel

Dans *Vercel Project → Settings → Environment Variables*, renseignez :

| Variable | Description |
| --- | --- |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Clé Web Firebase |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | `caissenregistreuse.firebaseapp.com` |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | `caissenregistreuse` |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | `caissenregistreuse.firebasestorage.app` |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | `282122001793` |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | `1:282122001793:web:14187d3c13e2b010d99c80` |
| `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID` | `G-XRWPNVSH5J` |
| `EMAIL_FOLLOW_UP` | `contact@senservicestechnology.online` |
| `EMAIL_FROM` | `SenServices Technology POS <contact@senservicestechnology.online>` |
| `FIREBASE_SERVICE_ACCOUNT_KEY` | JSON complet (ou Base64) de la clé de compte de service Firebase Admin SDK (requis pour l'écriture serveur sécurisée dans `orders`/`quotes`) |
| `RESEND_API_KEY` | Clé API Resend (recommandée) — *ou* configurez `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` |

> **Remarque importante sur l'adresse de suivi :** Le cahier des charges mentionne `contact.senservicestechnology.online` (format sans `@`). L'application utilise par défaut `contact@senservicestechnology.online` pour l'envoi SMTP/Resend, modifiable à tout moment depuis `/admin → E-mails & paramètres`.

---

## 3. Configuration DNS & SSL

1. Dans la zone DNS de `senservicestechnology.com`, ajoutez :
   - **Type** : `CNAME`
   - **Nom / Hôte** : `pos`
   - **Cible** : `cname.vercel-dns.com`
2. Configurez les redirections 301 pour les sous-domaines variantes `caissenregistreuse.senservicestechnology.com` et `caisses.senservicestechnology.com` vers `https://pos.senservicestechnology.com` (déjà déclarées dans `next.config.ts`).
3. Sur le domaine d'envoi e-mail (`senservicestechnology.online`), activez les enregistrements **SPF**, **DKIM** et **DMARC** pour garantir la délivrabilité hors spam.
4. Vérifiez que le certificat SSL est actif sur `https://pos.senservicestechnology.com`.
