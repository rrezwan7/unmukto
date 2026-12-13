# Unmukto

Own-tour catalog and booking platform, built with Next.js, TypeScript, PostgreSQL
and the existing Prisma 8 contract runtime.

For current admin sign-in and environment setup, read
[Admin setup](docs/ADMIN_SETUP.md). Current architecture and implementation phases
are in [Architecture review](ARCHITECTURE_REVIEW.md); see
[Project status](PROJECT_STATUS.md) for the latest checkpoint.

Checks: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.

## Local admin demo

Run `npm run demo` with port 3000 free, then sign in at
[Dashboard](http://localhost:3000/admin) using your configured admin GitHub
account. The **Demo** badge identifies the isolated environment. To use an
existing production build locally, run `npm run demo -- --start`.

The launcher requires Bash, OpenSSL and local PostgreSQL tools including
`pg_config` and `initdb`. It starts a private PostgreSQL cluster on
127.0.0.1 port 55492, applies the existing migrations there, and loads
sample data on first use. Data persists under `~/.local/share/unmukto-demo`.
The launcher disables booking email and overrides the database connection
for this process only. Ordinary `npm run dev` still uses your normal settings.
No real transfers are needed. The sample transactions are fictional.

Try [Sajek passenger lists](http://localhost:3000/admin/departures/1?tab=lists)
for multiple vehicles, two hotels and missing assignments. Print list uses
the current search and filters. Choose Save as PDF in the print dialog to
keep a copy. Admin printouts can contain contact details.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
