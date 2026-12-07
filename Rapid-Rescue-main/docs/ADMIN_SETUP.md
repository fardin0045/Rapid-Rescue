# Administrator setup

1. Set `MONGODB_URI`, `ADMIN_NAME`, `ADMIN_EMAIL` and `ADMIN_PASSWORD` in the root `.env`.
2. Use a unique email address that is not already used by a reporter/provider/driver account.
3. Set a strong administrator password of at least 12 characters.
4. Run:

   ```powershell
   npm run seed:admin -w server
   ```

5. Open `/login` and sign in with the administrator credentials.
6. Open `/admin`.

The public registration schema does not permit the `admin` role. The seed script refuses to promote a non-admin account by email. Keep the `.env` private and rotate the administrator password if it is exposed.

## Admin sections

- Overview: platform metrics, pending approvals and paid financial totals.
- Providers: approve, suspend and restore provider accounts.
- Drivers: approve or suspend drivers; driver approval requires an approved provider.
- Emergency requests: view current and historical emergency activity.
- Finance & payments: view invoices and payment attempts, issue invoices needing review, and record settlement references.
- Fare settings: edit Basic and Advanced platform-owned rates and commission.
- Admin activity: review audited administrator actions.
