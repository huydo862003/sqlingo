---
"sqlingo": patch
---

Port upstream sqlglot 30.6.0:

- fix(postgres): support dotted (schema-qualified) function names in `CREATE TRIGGER ... EXECUTE FUNCTION` DDL
- refactor(executor): extract JavaScript code generator into `src/generators/javascript.ts`
