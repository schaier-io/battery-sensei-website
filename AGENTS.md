# Battery Sensei website

Use pnpm. This is the TanStack Start site. The native macOS app ships separately.

- For product copy, use the [glossary](CONTEXT.md) and [product brief](PRODUCT.md). Pro is the tier. Lifetime and Yearly Patron are purchase options. Keep Guides distinct from the app's Saga history. Update affected translations in `src/lib/i18n/locales/`.
- Edit routes in `src/routes/`. TanStack regenerates `src/routeTree.gen.ts`. Reuse `src/components/ui/` before adding shadcn components with the [project setup](README.md).
- For prices, [Polar previews](api/price.ts) supply the live amount. The [local table](src/lib/pricing.ts) is a fallback. Keep credentials and Prisma server-side. Reuse the database client for the relevant runtime ([Vercel functions](lib/db.ts) or [Start](src/lib/db.ts)).
- The app release process publishes `public/version.json` and the signed `public/appcast.xml`. Hand edits to the appcast invalidate its signature. For feed changes run `pnpm test scripts/appcast-signature.test.ts`.
- Use `pnpm test` with the affected Vitest files. For deployment or data deletion changes, check [retention operations](docs/retention-operations.md). Database writes and deployments require explicit approval.
