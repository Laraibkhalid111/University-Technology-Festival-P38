# HTTP contract and screen map

Proposed endpoints are relative to /api. Put named async Axios functions in Frontend/src/api.jsx using one configured instance. Return JSON, with message and optional field errors on failure. Use 201 for creation, 200 for reads and updates, 400 for invalid fields, 401 for unauthenticated requests, 403 for forbidden operations, 404 for missing or hidden records and 409 for conflicts. Present a useful reason without disclosing hidden data. Never mutate on rejection.

## Views

Use these headings literally. Text in the path column is a proposed browser route. Provide direct navigation and refresh for every view.

| Heading | Path | Data and actions |
|---|---|---|
| Home | / | GET /home returns festival title, three dates, profile ID P38, current festival time, published total and up to three linked deadlines. Include Browse Events, Register and Sign In. |
| Events | /events | GET /events with q, format, state, sort, page. Show result count, six per page, Clear Filters and empty state. Each linked result includes code, title, format, fee, closing time and state. |
| Event Details | /events/:code | GET /events/:code returns published code, title, description, format, capacity with entry unit, fee in PKR, opening and closing times, organizer name and current registration state. Link from both Home and Events. |
| Sign In | /sign-in | POST /auth/signin with email, password. Resolve role from server. |
| Register | /register | POST /auth/register with name, email, password, university, academic division A/B/C. |
| Participant Dashboard | /participant | GET /participant/dashboard returns clock and Open events with links. |
| My Profile | /participant/profile | GET /participant/profile shows personal details including email, role and academic division. PATCH only name and university. Save. |
| Organizer Dashboard | /organizer | GET /organizer/dashboard returns clock and owned counts by state including Draft and zeros. |
| Manage Events | /organizer/events | GET /organizer/events?q= searches owned title or code. Create Event, Save, Publish and Unpublish by code. |
| Admin Dashboard | /admin | GET /admin/dashboard returns clock, configuration, lock status, all account counts by role and festival-wide event counts by state including drafts. Include configuration controls and admin-only draft inspection. |
| Users | /admin/users | GET /admin/users?q=&role= searches name or email with role filter. Create User for Organizer or Judge only. |

## Additional calls

- GET /auth/me returns identity. POST /auth/signout ends access. Hydrate before rendering protected routes. Every menu includes Home and Events. After sign-in include the appropriate destinations and Sign Out. Judge sees name, email and role on Home via /auth/me and has no privileged tools. No extra judge view required.
- GET /organizer/events/:code reads own record. POST /organizer/events creates a draft with code, title, description, format, capacity, fee, openingTime, closingTime. PATCH /organizer/events/:code sends changed editable fields only. POST /organizer/events/:code/publish and /unpublish (same prefix) take no ownership fields.
- PUT /admin/festival sets title, firstDate and initial festival clock on creation. Later PATCH /admin/festival updates title or unlocked firstDate only. POST /admin/festival/advance-clock accepts a strictly later clock. GET /admin/events and GET /admin/events/:code allow admin inspection only. POST /admin/users accepts name, email, password, role.
- List responses include items and matching total before slicing. Return page and pageSize for catalog. Use code in URLs, keys and user-visible event identifiers. Never rely on MongoDB IDs in the browser.
- Label fields visibly with the stated names, including Name, Email, Password, University, Academic Division, Role, Festival Title, First Date, Initial Festival Clock, Festival Clock, Code, Title, Description, Format, Capacity, Entry Fee, Opening Time, Closing Time, State and Sort. Match actions exactly as specified in REQUIREMENTS.md page 3. Provide visible search labels, filter labels, navigation, validation reasons and loading/empty states. Keep entered values on failure. Prevent duplicate submits.
