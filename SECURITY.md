# Security notes

- The dashboard is behind a login at `/`. Sessions use a signed httpOnly cookie.
- The demo account is meant for portfolio visitors and only has the viewer role.
- Admin accounts can add users, deactivate them and delete them; passwords are hashed and never returned.
- Data endpoints require a session; unauthenticated requests get 401.
- The dashboard reads the store's read-only analytics feed with the `ANALYTICS_KEY` header set on the server, never in the browser.

(c) 2026 Mai Mahmoud Kamal Muhammed. All rights reserved.
