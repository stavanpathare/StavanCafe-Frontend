# Brewora Loyalty Card

A digital stamp card for Brewora cafe in Karve Nagar, Pune. The customer pages and admin dashboard are served by one Node.js + Express server. Data is stored in MongoDB Atlas with Mongoose.

## Features

- Customer signup and private loyalty card with a QR code
- Admin login with bcrypt password hashes and JWT authentication
- Atomic stamp updates, cooldown enforcement, and staff-confirmed reward claims
- Lifetime visit totals remain separate from the resettable card stamp count
- Searchable customer list and admin camera scanner with manual search fallback
- Shop branding and logo upload
- Reports with daily signup and stamp charts
- Offer history; Google Wallet pass creation and stamp updates when Wallet is configured

## Requirements

- Node.js 20.19.0 or newer
- npm
- MongoDB Atlas database and connection string

## Local setup

The project directories in this checkout are named `Backend` and `Frontend` (case-sensitive on deployment).

1. Copy the environment template and edit it:

   ```powershell
   if (-not (Test-Path Backend\.env)) { Copy-Item Backend\.env.example Backend\.env }
   ```

2. Set `MONGODB_URI`, `JWT_SECRET`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in `Backend\.env`. Use a long, unique JWT secret and a strong owner password. Do not commit `.env`.
3. Install dependencies and start the application:

   ```powershell
   Set-Location Backend
   npm install
   npm start
   ```

   The server connects to MongoDB, creates the default Brewora shop if needed, and creates the owner account if the configured email does not already exist. You can also run `npm run seed:admin` to seed explicitly; that command requires `ADMIN_EMAIL` and `ADMIN_PASSWORD`.

4. Visit:

   - Customer signup: `http://localhost:3000/customer/signup.html`
   - Admin login: `http://localhost:3000/admin/login.html`

The app also serves `/admin/index.html`, `/admin/scan.html`, `/admin/customers.html`, `/admin/messages.html`, `/admin/shop.html`, and `/admin/report.html`.

### Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `PORT` | No | HTTP port; defaults to `3000`. Render supplies this automatically. |
| `NODE_ENV` | No | Use `production` when deployed. |
| `MONGODB_URI` | Yes | MongoDB Atlas connection string. |
| `JWT_SECRET` | Yes for admin use | Secret used to sign admin tokens. |
| `JWT_EXPIRES_IN` | No | JWT lifetime; defaults to `1d`. |
| `ADMIN_NAME` | No | Name for the initial owner; defaults to `Brewora Owner`. |
| `ADMIN_EMAIL` | Recommended | Email for creating the initial owner. |
| `ADMIN_PASSWORD` | Recommended | Password for creating the initial owner. |
| `CORS_ORIGIN` | No | Exact browser origin allowed to call the API. Set this to the Netlify site origin when frontend and backend are separate; leave blank for same-origin hosting. |
| `LOGO_UPLOAD_DIR` | No | Logo storage directory. Defaults to `Frontend/assets/logo`. |
| `GOOGLE_WALLET_ISSUER_ID` | For Wallet | Google Wallet issuer ID. |
| `GOOGLE_WALLET_CLASS_ID` | For Wallet | ID of an existing, approved Loyalty Class, such as `<issuer-id>.brewora_loyalty`. |
| `GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL` | For Wallet | Service account authorized for the issuer. |
| `GOOGLE_WALLET_PRIVATE_KEY` | For Wallet | Service account private key; configure as a secret in Render. |

## Render deployment

1. Push the project to a Git provider connected to Render.
2. In Render, create a **Web Service** for the repository.
3. Set **Root Directory** to `Backend` (the directory name is case-sensitive).
4. Set **Build Command** to `npm ci` and **Start Command** to `npm start`.
5. Add environment variables in Render's service settings:
   - `NODE_ENV=production`
   - `MONGODB_URI`
   - `JWT_SECRET`
   - `ADMIN_NAME`
   - `ADMIN_EMAIL`
   - `ADMIN_PASSWORD`
   - `CORS_ORIGIN` = your exact Netlify site origin, such as `https://brewora.netlify.app` (no trailing slash). Leave it blank only if the frontend is served from the same Render service.
   - To enable Google Wallet, also set `GOOGLE_WALLET_ISSUER_ID`, `GOOGLE_WALLET_CLASS_ID`, `GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL`, and `GOOGLE_WALLET_PRIVATE_KEY`. Never commit the private key.
6. Configure MongoDB Atlas network access for the Render service's outbound IP addresses. If you temporarily allow `0.0.0.0/0`, use a dedicated database user with a strong password and restrict access as soon as possible.
7. Deploy. The server uses Render's `PORT` value, trusts the single Render proxy hop for client IP rate limiting, and seeds the default shop and initial owner on startup.
8. Open `/admin/login.html` on the deployed service and sign in with the configured owner credentials.

### Persistent logo storage on Render

Uploaded logos are files, so they need persistent storage if they must survive service replacement or redeployment. Attach a Render persistent disk mounted at `/var/data`, then set:

```text
LOGO_UPLOAD_DIR=/var/data/logo
```

The app serves files from that directory at `/assets/logo/`. Without a persistent disk, uploaded files may be lost when Render replaces the instance.

## Netlify frontend deployment

1. Create a Netlify site from the same repository.
2. Set **Base directory** to `Frontend`, leave **Build command** empty, and set **Publish directory** to `.`. The frontend is static HTML/CSS/JavaScript and has no build step.
3. In `Frontend/api-config.js`, confirm `apiBaseUrl` points to the Render backend, for example `https://brewora-backend.onrender.com/api`, then deploy the frontend.
4. In Render's environment settings, set `CORS_ORIGIN` to the exact Netlify site origin shown in Netlify (for example `https://brewora.netlify.app`, without a trailing slash). If you use a custom domain, use that origin instead.
5. Redeploy the Render backend after changing `CORS_ORIGIN`, then open the Netlify site and test signup and admin login.

The frontend's admin and customer pages use this shared API configuration. It also resolves uploaded logo paths against the backend origin so logos continue to load from Render.

When Express serves the frontend, it provides `/api-config.js` dynamically with a same-origin `/api` base and same-origin asset URLs. The static file in `Frontend/api-config.js` continues to point Netlify deployments to the Render API. Set `CORS_ORIGIN` to the Netlify origin for split hosting; it may be blank when the frontend is served by Express.

## API overview

Public customer endpoints:

- `POST /api/customers/signup`
- `GET /api/customers/card/:publicId`
- `GET /api/customers/card/:publicId/qr` (PNG image)
- `GET /api/shop/public`
- `GET /api/wallet/google/:publicId`

Admin endpoints require `Authorization: Bearer <JWT>`:

- `POST /api/auth/login`
- `GET /api/customers`
- `GET /api/scan/lookup/:publicId`
- `POST /api/scan/stamp`
- `POST /api/scan/redeem`
- `GET/PUT /api/shop`
- `GET/POST /api/messages`, `DELETE /api/messages/:messageId`
- `GET /api/reports/home`
- `GET /api/reports/summary?range=7d|30d|90d`

The stamp endpoint atomically increments one stamp per eligible request and never exceeds the configured reward target. The cooldown and reward-ready checks are enforced server-side. Only authenticated staff can claim a ready reward; claiming resets card stamps but does not reset lifetime visits.

## Notes

- `Frontend/assets/logo/logo.png` is the default brand image used in the page headers and browser tab icons. A logo uploaded in Shop settings overrides it on customer cards.
- Google Wallet pass creation, updates, ready-reward notifications, offer delivery, and nearby-location sync require the issuer, service account, and approved class settings described above. Offers notify customers who have added the Brewora Wallet pass; customers without a saved pass are skipped. Cafe coordinates from Shop settings are synced as Wallet merchant locations for nearby notifications.
- Report reward-earned and reward-claimed totals are all-time sums of customer counters. Stamp totals and daily stamp charts use Visit records, while pending rewards count customers whose reward is ready.
- Customer QR images are generated by the backend, so they do not depend on a browser CDN. The admin scanner and report charts still use CDNs and need network access.
- Google Wallet requires an enabled Wallet API, a service account authorized for the issuer, and an approved Loyalty Class. Set its exact ID as `GOOGLE_WALLET_CLASS_ID`.
