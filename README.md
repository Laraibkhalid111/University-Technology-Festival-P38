
# The Fifth Dimension 2027

> The Future Has Another Dimension.

An inter-university technology and innovation festival management platform built using the MERN stack, designed to streamline event discovery, participant management, festival administration and event publication.

## About the Project

The Fifth Dimension 2027 is a full-stack web application developed for the CSC336 Web Technologies Terminal Examination — Profile P38.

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
| Authentication | JWT |
| Password Security | bcryptjs |
| Routing | React Router DOM |
| Form Handling | React Hook Form |
| Validation | Zod |
| Version Control | Git and GitHub |

## Project Architecture

The application follows a modular MERN architecture inspired by the Baby Bloom project, with separate frontend and backend directories.

```text
The-Fifth-Dimension-2027/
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

## Development Status

🚧 Currently under development.

## Academic Information

| | |
|---|---|
| Course | CSC336 — Web Technologies |
| Assessment | Terminal Examination |
| Assigned Profile | P38 |
| Developer | Laraib Khalid |
| Registration Number | FA24-BSE-149 |

---

**The Fifth Dimension 2027**

Exploring possibilities beyond conventional dimensions of technology and innovation.

© 2027 Laraib Khalid. All rights reserved.
