# Time Sum Calculator

A Next.js and TypeScript calculator for adding durations and applying multipliers.

## Getting started

Requires Node.js 20.9 or newer.

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). Use `pnpm build` and
`pnpm start` for a production build, `pnpm test` to run the calculation tests, or
`pnpm typecheck` to check TypeScript types.
The tests use `tsx` to support all Node.js versions listed above.

On Windows PowerShell, use `pnpm.cmd` instead of `pnpm` if the execution policy
blocks `pnpm.ps1` (for example, `pnpm.cmd dev`).

The Next.js app and global styles are in `app/`; the calculation logic is in
`lib/`.
