# HSEHUB API Specification

The API is versioned below `/api/v1`.

## Current Phase 2A endpoints

### `GET /api`
API metadata and configured adapter modes.

### `GET /api/v1/health`
Returns application and database health. HTTP 503 is returned when PostgreSQL is unreachable.

## Common responses

- Success: `{ "success": true, ... }`
- Not found: `{ "success": false, "code": "NOT_FOUND", "message": "..." }`
- Validation: `{ "success": false, "code": "VALIDATION_ERROR", "details": ... }`
- Application error: `{ "success": false, "code": "...", "message": "..." }`

Protected endpoints will require server-side sessions and permissions. V1 endpoints must not rely on frontend role visibility.
