# The Fifth Dimension 2027

Claude Code instruction pack for CSC336 P38, Task 1. Extract the Markdown files into the project root alongside Backend/ and Frontend/ if they already exist. Merge existing documentation carefully. Keep your own DESIGN.md separate. Start Claude Code in that root and send:

> Read CLAUDE.md and every document it references. Implement The Fifth Dimension 2027 through all local phases. Follow Baby Bloom's structure and the complete P38 text. Leave visual design to me. Run the checks, fix failures and update PROGRESS.md with evidence. Report any remaining deployment and submission steps.

## Local run contract for Claude to implement

Require a compatible Node LTS and a transaction-capable MongoDB deployment. Provide Backend/.env.example with empty MONGODB_URI, TEST_MONGODB_URI, ACCESS_TOKEN_SECRET, APP_ORIGIN, PORT and private seed inputs. Copy locally into ignored Backend/.env. Never expose server secrets through Vite. Reject identical test and live database targets. Configure Vite to proxy /api to Express. Use one same-origin HTTPS deployment where practical.

After implementation, run these from the repository root in separate terminals as appropriate. Use npm install to generate initial lockfiles before npm ci. Seed once on a fresh configured database.

```sh
npm --prefix Backend ci
npm --prefix Frontend ci
npm --prefix Backend run seed
npm --prefix Backend run dev
```

```sh
npm --prefix Frontend run dev
```

```sh
npm --prefix Backend test
npm --prefix Frontend test
npm --prefix Frontend run build
npm --prefix Frontend run test:e2e
```

Claude should implement the scripts, document any browser installation step, record actual ports and hosting instructions here, and support npm --prefix Backend start for production. This pack contains instructions only. No implementation or deployment has been performed.
