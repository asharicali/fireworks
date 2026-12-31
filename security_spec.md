# Security Specification — Hatinggabi 2027 Visitor Counter

## 1. Data Invariants
- The application stores **no PII** (no names, emails, IPs, or user accounts).
- Only one document path is exposed: `/stats/visits`.
- `/stats/visits` MUST contain exactly two fields: `count` (integer, `1 <= count <= 1000000000`) and `updatedAt` (server timestamp matching `request.time`).
- Collection listing (`list`) and document deletion (`delete`) are strictly forbidden.
- Initial creation (`create`) is allowed ONLY for document ID `visits` with `count == 1` and `updatedAt == request.time`.
- Updates (`update`) may ONLY modify `count` and `updatedAt`, MUST strictly increment `count` by exactly `+1` (`incoming().count == existing().count + 1`), and MUST set `updatedAt == request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads (All MUST return PERMISSION_DENIED)
1. **Shadow field on create**: `/stats/visits` `{ "count": 1, "updatedAt": "<serverTime>", "isAdmin": true }`
2. **Inflated initial count**: `/stats/visits` `{ "count": 99999, "updatedAt": "<serverTime>" }`
3. **Jump increment on update**: `/stats/visits` `{ "count": "<existing + 10>", "updatedAt": "<serverTime>" }`
4. **Decrement attack on update**: `/stats/visits` `{ "count": "<existing - 1>", "updatedAt": "<serverTime>" }`
5. **Reset to zero attack**: `/stats/visits` `{ "count": 0, "updatedAt": "<serverTime>" }`
6. **Float/string type poisoning**: `/stats/visits` `{ "count": "42", "updatedAt": "<serverTime>" }`
7. **Shadow field on update**: `/stats/visits` `{ "count": "<existing + 1>", "updatedAt": "<serverTime>", "note": "hacked" }`
8. **Forged past timestamp**: `/stats/visits` `{ "count": "<existing + 1>", "updatedAt": "2020-01-01T00:00:00Z" }`
9. **Wrong document ID**: `/stats/fakeCounter` `{ "count": 1, "updatedAt": "<serverTime>" }`
10. **Oversized ID poisoning**: `/stats/<1500-char-id>` (any read or write)
11. **Collection scraping**: `list /stats`
12. **Document deletion or arbitrary collection write**: `delete /stats/visits` or `create /arbitrary/doc`
