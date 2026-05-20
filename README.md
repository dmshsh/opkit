# OpKit — Mini CRM with Real-time Task Management

Mini-CRM built as a test assignment. React + NestJS + PostgreSQL + WebSocket.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, TypeScript, Vite, React Router, socket.io-client, Axios |
| Backend | NestJS 10, TypeScript, Passport/JWT, socket.io |
| Database | PostgreSQL 16, Prisma ORM |
| Infra | Docker Compose |

## Project Structure

```
opkit/
├── backend/
│   ├── prisma/
│   │   └── schema.prisma        # DB schema (User, Task, TaskStatus enum)
│   └── src/
│       ├── auth/                # Registration, login, JWT guard + strategy
│       │   ├── dto/             # RegisterDto, LoginDto (class-validator)
│       │   ├── auth.service.ts
│       │   ├── auth.controller.ts
│       │   ├── auth.module.ts
│       │   ├── jwt.strategy.ts
│       │   └── jwt-auth.guard.ts
│       ├── tasks/               # CRUD + WebSocket gateway
│       │   ├── dto/             # CreateTaskDto, UpdateTaskDto
│       │   ├── tasks.service.ts
│       │   ├── tasks.controller.ts
│       │   ├── tasks.gateway.ts # @WebSocketGateway — emits task:created/updated/deleted
│       │   ├── tasks.module.ts
│       │   └── tasks.service.spec.ts  # Unit tests
│       ├── prisma/              # Global PrismaService
│       ├── app.module.ts
│       └── main.ts
└── frontend/
    └── src/
        ├── api/api.ts           # Axios instance with JWT interceptor
        ├── contexts/            # AuthContext (token in localStorage)
        ├── pages/
        │   ├── LoginPage.tsx
        │   ├── RegisterPage.tsx
        │   └── TasksPage.tsx    # Kanban board + WS listener
        └── types/index.ts
```

## Local Setup

### Prerequisites
- Node.js 18+
- Docker & Docker Compose

### 1. Start the database

```bash
docker compose up -d
```

### 2. Backend

```bash
cd backend
npm install
npx prisma migrate dev --name init   # creates tables
npm run start:dev                     # http://localhost:3000
```

> The `.env` file is already committed with local defaults:
> ```
> DATABASE_URL="postgresql://opkit:opkit@localhost:5432/opkit"
> JWT_SECRET="opkit_jwt_secret_change_in_production"
> ```

### 3. Frontend

```bash
cd frontend
npm install
npm run dev    # http://localhost:5173
```

### 4. Run tests

```bash
cd backend
npm test
```

## API Reference

### Auth

| Method | Endpoint | Body | Description |
|---|---|---|---|
| POST | `/auth/register` | `{ email, password }` | Register, returns JWT |
| POST | `/auth/login` | `{ email, password }` | Login, returns JWT |

### Tasks (JWT required)

| Method | Endpoint | Body | Description |
|---|---|---|---|
| GET | `/tasks` | — | List all user's tasks |
| POST | `/tasks` | `{ title, description? }` | Create task |
| PATCH | `/tasks/:id` | `{ title?, description?, status? }` | Update task |
| DELETE | `/tasks/:id` | — | Delete task |

Status values: `TODO` → `IN_PROGRESS` → `DONE`

## WebSocket Events

Connection: `ws://localhost:3000`

| Event | Payload | Trigger |
|---|---|---|
| `task:created` | Full task object | New task created |
| `task:updated` | `{ id, status, timestamp }` | Task status changed |
| `task:deleted` | `{ id }` | Task deleted |

All events are broadcast to **all connected clients** — open two browser tabs with the same account to see real-time sync.
