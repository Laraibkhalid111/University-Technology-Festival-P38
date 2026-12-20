
# University Technology Festival P38

> Discover workshops and competitions across three days of technology. Profile P38.

An inter-university technology and innovation festival management platform built using the MERN stack, designed to streamline event discovery, participant management, festival administration and event publication.

Testing Credentials: 
 
ADMIN_NAME= Laraib
ADMIN_EMAIL= Laraib@P38.com
ADMIN_PASSWORD= 123

ORGANIZER_A_NAME=Organizer A
ORGANIZER_A_EMAIL=organizerA@P38.com
ORGANIZER_A_PASSWORD=1234

ORGANIZER_B_NAME=Organizer B
ORGANIZER_B_EMAIL=organizerB@P38.com
ORGANIZER_B_PASSWORD=12345

User: participant
Email: participant@gmail.com
Password: 123

Name: participant2
Email: participant2@gmail.com
Password: 123

Judge : Judge1
email: Judge1@gmail.com
password: 123

Judge : Judge2
email: Judge2@gmail.com
password: 123

Judge : Judge3
email: Judge3@gmail.com
password: 123


## About the Project

University Technology Festival is a full-stack web application developed for the CSC336 Web Technologies Terminal Examination — Profile P38.

The platform provides a centralized environment for visitors, participants, organizers, judges and administrators to interact with a three-day university technology festival.

## Core Features

### Public Portal
- Festival information and registration deadlines
- Event discovery, search, filtering and sorting
- Detailed event information
- Participant registration and authentication

### Participant Portal
- Participant dashboard
- Open event discovery
- Personal profile management

### Organizer Portal
- Organizer dashboard
- Event creation and management
- Draft, publish and unpublish workflows
- Event state monitoring
- Registration window validation

### Administration Portal
- Festival configuration
- Administrator-controlled festival clock
- Role-based user management
- Festival-wide statistics
- Organizer and judge account creation

### Judge Access
- Secure authentication
- Account identity verification
- Restricted role-based access

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React.js, Vite |
| Backend | Node.js, Express.js |
| Database | MongoDB |
| ODM | Mongoose |
| API Integration | Axios |
| Time zone | Luxon (Asia/Karachi) |
| Authentication | JWT |
| Password Security | bcryptjs |
| Routing | React Router DOM |
| Form Handling | React Hook Form |
| Validation | Zod |
| Version Control | Git and GitHub |

## Project Architecture

The application follows a modular MERN architecture inspired by the Baby Bloom project, with separate frontend and backend directories.

```text
University Technology Festival P38/
├── Backend/
│   ├── controllers/
│   ├── models/
│   ├── routes/
│   ├── middleware/
│   ├── services/
│   ├── utils/
│   ├── scripts/
│   ├── tests/
│   └── connection.js
├── Frontend/
│   ├── src/
│   └── public/
├── CLAUDE.md
├── REQUIREMENTS.md
├── ARCHITECTURE.md
├── API.md
├── DESIGN.md
├── DEPLOYMENT.md
├── IMPLEMENTATION.md
├── TEST_CASES.md
└── README.md
```

## P38 Business Rules

- Three consecutive festival days.
- Maximum event capacity of 22 entries.
- Maximum entry fee of PKR 7,000.
- Maximum two simultaneous published workshop registration windows per organizer.
- Pakistan Standard Time with one-minute precision.
- Permanent festival date locking after first publication.
- Dynamic event states: Draft, Upcoming, Open and Closed.
- Six events per catalog page.
- Default catalog order: Open → Closed → Upcoming.

## Security

- Role-based access control
- Secure password hashing
- Protected API endpoints
- Server-side input validation
- Event ownership enforcement
- Environment-based credential management

## Running locally

```
npm --prefix Backend ci && npm --prefix Frontend ci
cp Backend/.env.example Backend/.env    # fill in MONGODB_URI, ACCESS_TOKEN_SECRET, APP_ORIGIN
npm --prefix Backend run dev            # API on http://localhost:3000
npm --prefix Frontend run dev           # site on http://localhost:5173 (proxies /api)
```

Tests use a temporary in-memory MongoDB replica set and never touch the live database:

```
npm --prefix Backend test
npm --prefix Frontend test
npm --prefix Frontend run build
```

Seed and readiness (safe to repeat): `npm --prefix Backend run seed -- --check`. See DEPLOYMENT.md for accounts, the release fixture and hosting on Render and Vercel.

## Design

Ink, Parchment & Ember: black page bands, warm beige surfaces and a restrained burnt-orange accent, with Instrument Serif, Geist and Geist Mono. See DESIGN.md.

## Development Status

All eleven P38 views and rules are implemented and tested locally. Live deployment and private submission are pending (see PROGRESS.md and DEPLOYMENT.md).

## Academic Information

| | |
|---|---|
| Course | CSC336 — Web Technologies |
| Assessment | Terminal Examination |
| Assigned Profile | P38 |
| Developer | Laraib Khalid |
| Registration Number | FA24-BSE-149 |

---

**University Technology Festival P38**

© 2027 Laraib Khalid. All rights reserved.
