# InventoryPro

InventoryPro is an Angular 18 standalone application backed by a Flask REST API and PostgreSQL. Product and account data are stored on the server; there is no demo-data fallback.

## Frontend

From the project root, install the dependencies:

```powershell
npm install
```

Start the Angular development server:

```powershell
npm start
```

The frontend runs at:

`http://localhost:4200`

## Backend

### 1. Configure environment variables

Copy `backend/.env.example` to `backend/.env`.

Update the following values with your PostgreSQL configuration:

- DB_USER
- DB_PASSWORD
- DB_HOST
- DB_PORT
- DB_NAME
- SECRET_KEY

Use a long, random secret key for `SECRET_KEY`.

**Important:** Do not commit `backend/.env` to GitHub. Only commit `.env.example`.

### 2. Set up the Python environment

Open PowerShell from the project root and run:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

### 3. Configure the PostgreSQL database

Create a PostgreSQL database named:

`inventory_db`

Apply the SQL migration file:

`backend/migrations/001_add_activity_and_jwt_revocation.sql`

Execute this migration against the existing `inventory_db` database once. It creates the activity and JWT revocation tables and indexes without dropping or recreating existing tables.

### 4. Start the Flask backend

From the backend directory, run:

```powershell
python run.py
```

The backend API runs at:

`http://localhost:5000`

Product and activity endpoints require a valid JWT access token.

## Main Features

- Signup, login, session restoration, and logout
- Product creation, viewing, updating, and deletion
- Product details and search
- Category and stock-status filters
- Product sorting and pagination
- Stock alerts and dashboard statistics
- Recent server-recorded product activity
- Excel and PDF export of currently filtered products

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | Angular 18 |
| Backend | Python Flask |
| Database | PostgreSQL |
| ORM | Flask-SQLAlchemy |
| Authentication | Flask-JWT-Extended |
| API | REST API |

## Security Notes

- Actual environment variables and credentials must not be committed.
- JWT access tokens are used to protect authenticated API endpoints.
- The frontend stores the access token in browser storage according to the Remember me selection.
- Use HTTPS and an appropriate secure token-storage strategy for production deployments.

## Running the Application

Start the Flask backend on port `5000` and the Angular frontend on port `4200`.

Open the frontend in your browser:

`http://localhost:4200`

Ensure PostgreSQL is running and the database configuration is correct before using the application.
