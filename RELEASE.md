# Seed and live submission

Illustrative dates only. Confirm dates before first live publication because publication permanently locks them. The assessment deadline is 24 hours from the actual release, independent of the simulated clock.

## Reproducible fixture

Use University Technology Festival, P38, May 20–22 2027 (seed: `npm --prefix Backend run seed`, see DEPLOYMENT.md). All table dates are in May 2027 at Pakistan time. On a new database initialize May 01 09:00. Create dedicated Administrator, Organizer A and Organizer B with private environment inputs. Add a Judge and Participant for local checks. Give each event a meaningful description. Create drafts, publish through normal validation, then advance once to May 10 12:00. Leave this final clock for submission, more than seven days before the festival. Do not backdate the clock to replay a seed.

| Code | Title | Owner | Format | Capacity | PKR | Opens | Closes | Result |
|---|---|---|---|---:|---:|---|---|---|
| A10 | Circuit Lab | A | Workshop | 22 | 0 | 08 10:00 | 11 12:00 | Open |
| A2 | Sensor Lab | A | Workshop | 12 | 0 | 10 12:00 | 11 12:00 | Open |
| B1 | Robot Race | B | Competition | 10 | 7000 | 03 09:00 | 10 12:00 | Closed |
| C1 | Logic Cup | A | Competition | 8 | 500 | 02 09:00 | 05 12:00 | Closed |
| D1 | Design Lab | B | Workshop | 1 | 500 | 10 12:01 | 10 13:00 | Upcoming |
| E1 | AI Sprint | B | Competition | 20 | 200 | 12 10:00 | 14 09:00 | Upcoming |
| F1 | Cloud Lab | A | Workshop | 15 | 1500 | 11 12:00 | 19 23:59 | Upcoming |

Expected default order A10, A2, C1, B1, D1, E1, F1. Home total 7 and deadlines D1, A10, A2. Organizer A owns 2 Open, 1 Closed, 1 Upcoming. B owns 0 Open, 1 Closed, 2 Upcoming. Add one unpublished valid draft per owner for privacy tests and count one Draft each. Admin sees 9 events including those two drafts. Re-running seed on configured data must safely skip or refuse without changes.

## Release gates

- [ ] Establish actual release time, timezone and cutoff. Record deadline privately. Do not guess a date.
- [ ] Ignore real .env files, node_modules, dist, .venv and private test data. Commit only blank example keys. Scan tracked files and Git history for secrets. Replace exposed credentials privately before release.
- [ ] Run both clean installs, all tests and frontend production build. Verify production environment, transaction support, persistent DB, HTTPS API and SPA fallback after API routes. Never return index.html for unknown API routes.
- [ ] With permission, push release to main in the private GitHub repository. Deploy exactly that revision over HTTPS. Check git rev-parse HEAD against deployment revision. Preserve URLs for subsequent work.
- [ ] Verify configured title, dates, clock gap, two organizer accounts, seven or more published events, both formats and all three public states. Use a fresh browser on production, reload deep links, check desktop and mobile and test dedicated account access. Use staging for destructive or irreversible cases.
- [ ] Privately submit live HTTPS URL, private repository URL, deployed commit ID and dedicated test access for Administrator, Organizer A and Organizer B within 24 hours of release. Verify access before submission. Send passwords only through the private submission channel. Never store them in this document or GitHub. Confirm receipt separately.
