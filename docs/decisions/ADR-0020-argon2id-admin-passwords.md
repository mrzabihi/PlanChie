# ADR-0020 — Argon2id admin password hashing with rehash-on-login

- **Status:** Accepted (2026-12-26)
- **Supersedes:** ADR-0016 D1 (scrypt password hashing)
- **Context:** P0-4 of the 2026-12-26 post-V1.4 hardening pass

## Context

ADR-0016 D1 chose scrypt (`N=16384, r=8, p=1`) because it ships in
`node:crypto` and avoided a native dependency. It explicitly noted that if a
requirement later mandates Argon2id, the self-describing `scrypt$N$r$p$…`
prefix makes a transparent rehash-on-login migration possible, and that this
would be a separate ADR.

The 2026-12-26 hardening pass raised P0-4: move admin password hashing to
Argon2id (the OWASP Password Storage Cheat Sheet's first recommendation) with
rehash-on-login for existing scrypt hashes. The owner approved installing the
`argon2` dependency.

## Decision

1. **Hash with Argon2id** at the OWASP minimum: `m=19456` KiB, `t=2`, `p=1`,
   32-byte hash, 16-byte salt, stored as the standard PHC string
   `$argon2id$v=19$m=19456,t=2,p=1$<salt>$<hash>`.
2. **Keep verifying legacy scrypt hashes** (`scrypt$N$r$p$<salt hex>$<key hex>`)
   so no data migration is needed and no admin is locked out.
3. **Rehash on login:** `needsPasswordRehash(stored)` returns true for a legacy
   scrypt hash or an Argon2id hash below the current parameters. After a
   successful `loginAdmin`, the password is re-hashed to Argon2id and the
   credential updated, with a `password_rehashed` security event. The upgrade
   is best-effort — a failure never blocks a valid sign-in.
4. **Timing equalization:** the unknown-username dummy hash is a valid Argon2id
   hash so a login attempt against an unknown username still performs a full
   Argon2id verify.
5. **Dependency:** `argon2@0.44.0` in `@planchie/core`, `@planchie/admin`, and
   `@planchie/web`; `serverExternalPackages: ["argon2"]` in both Next configs so
   the native addon is loaded at runtime rather than bundled by webpack.
   `scripts/admin-recover.mjs` writes Argon2id hashes too.

## Why 0.44.0 and not 0.45.x

`argon2@0.45.3`'s Windows prebuild (`argon2.glibc.node`) fails to load on this
machine (`No native build was found for platform=win32 …`); 0.44.0's prebuild
loads and hashes correctly. 0.44.0 is the latest version verified working on
the Windows dev environment.

## Consequences

- New and rehashed admin passwords are Argon2id; existing scrypt hashes keep
  working and upgrade on the next successful login.
- Adds a native dependency (`argon2`, with `node-gyp-build`, `@phc/format`,
  `@epic-web/invariant`, `cross-env` transitive) to the workspace.
- The invite password hasher (`packages/core/src/invite/password-hasher.ts`)
  is a separate, older scrypt format (`scrypt$<salt>$<hash>`) and is out of
  scope for P0-4; it remains scrypt.
- ADR-0016 D1 is superseded for admin passwords; the rest of ADR-0016 stands.
