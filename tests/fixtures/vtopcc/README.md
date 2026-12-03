# VTOPCC fixtures

Anonymized HTML captured from a real, authorized VTOPCC session, one file per module:

- `<module>.html`: output of `scripts/anonymize-fixture.mjs`, reviewed by hand.
- `<module>.expected.json`: the records the parser must produce from it.

`tests/vtopcc-fixtures.test.ts` runs every **verified** parser against its fixture and fails if a verified parser has no fixture. There are none yet.

Never commit an un-reviewed capture. Never commit credentials, cookies or tokens.
