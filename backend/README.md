# FoodRescue AI — Backend Status

The frontend now uses AWS Cognito through Amplify Auth for invitation-only sign-in and password management. The records API and database have not been selected or implemented.

## Cognito setup expected by the frontend

- Configure a Cognito user pool for email sign-in and disable self-registration.
- Create a browser app client without a client secret.
- Create the `donor`, `ngo`, `courier`, and `admin` user-pool groups.
- Provision users privately and assign exactly one group. Do not let clients select or edit their role.
- Set `VITE_COGNITO_USER_POOL_ID` and `VITE_COGNITO_USER_POOL_CLIENT_ID` in `frontend/.env.local` using the local-only values from `frontend/.env.example`.
- Do not put AWS access keys or other credentials in frontend environment variables or source control.

The admin group is operator-managed; there is no public admin signup or admin navigation on the public site.

## Not implemented

- No AWS records API or database has been selected.
- Listings and event planning notices are in-memory test records, scoped to the current signed-in account and cleared when the account changes.
- NGO matching, shared listings, dispatch assignment, server-verified OTPs, photo uploads, audit history, and analytics require a secured records service.

When an API is added, it must validate Cognito JWTs and enforce role-based authorization server-side. Frontend route guards are not an authorization boundary.
