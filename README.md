# URL-Shortener
## 📌 Overview

- The URL Shortener allows users to:

- Convert long URLs into short links

- Access original URLs using shortened codes

- Track basic usage (optional)

- Improve link sharing and readability

- This project demonstrates backend logic, database design, and REST API concepts commonly used in real-world systems.

## ✨ Features

- Generate short URLs from long URLs

- Redirect short URLs to original URLs

- Unique short code generation

- URL validation

- Duplicate URL handling

- Optional click count tracking

- RESTful API design

- Error handling for invalid or expired links

## 🛠 Tech Stack

- Frontend (Optional)

- HTML

- CSS

- JavaScript

- React
  
## Backend

- Node.js

- Express.js

## Database

- MongoDB
- Redis is used as an optional cache for frequently accessed short-link redirects. Set `REDIS_URL` to your Redis connection URL; without Redis, redirects continue to use MongoDB.

## Tools

- Mongoose

- Postman (API testing)

## API routes

Versioned API endpoints use the `/api/v1` prefix:

- `/users` for registration, login, account details, and API keys
- `/urls` for creating and managing links and analytics
- `/payment` for Pro plan checkout and payment history
- `/notifications` for authenticated notification management and real-time events
- `/links` for API-key-based link creation

Short links redirect from the root path (`/<short-code>`).

Notification REST endpoints are available at `/api/notifications` (and under
`/api/v1/notifications`). The authenticated `/events` endpoint streams live
notifications over Server-Sent Events. Notifications are stored in MongoDB;
click milestones are in-app only, while expiry, billing, and security alerts
are also emailed when SMTP is configured with `SMTP_HOST`, `SMTP_FROM`, and
the optional SMTP authentication settings in `server/.env`.

## Run with Docker Compose

Copy `server/.env.example` to `server/.env` and replace `JWT_SECRET` with a
long, random value. Configure `BASE_URL` and `FRONTEND_URL` for your deployment.
Then run `docker compose up --build`. The API listens on port 5000; MongoDB
and Redis run on the private Compose network with persistent volumes.

The API is available at `/healthz` for container health checks.

## CI/CD

GitHub Actions runs the server tests, client production build, and API Docker
image build for pull requests to `main` and pushes to `main`. On pushes to
`main` or version tags matching `v*`, it publishes the API image to GitHub
Container Registry as `ghcr.io/ranjani-31/url-shortener-` with branch/tag and
commit-SHA tags. The workflow delivers the container image; deploying it to a
hosting provider is not configured.
