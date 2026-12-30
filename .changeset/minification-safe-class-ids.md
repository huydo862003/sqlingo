---
"sqlingo": patch
---

fix: replace `constructor.name` with stable `.key` / `DIALECT_NAME` throughout

Expression nodes, dialect classes, serde, and lineage were using
`constructor.name` to identify types at runtime. Minifiers rename class
identifiers, so this caused silent bugs (wrong SQL output, serde failures)
in minified consumer bundles even with `keepNames: true` in the library's
own build.

Changes:
- `qualify_tables`: use `func._constructor.key` instead of `func.constructor.name` for `DEFAULT_FUNCTIONS_COLUMN_NAMES` lookup
- `postgres`: use `ExplodingGenerateSeriesExpr.key` as the map key
- `lineage`: use `scope.expression._constructor.key.toUpperCase()` for SetOp node labels
- `dialect`: use `this._constructor.DIALECT_NAME` in `hash()`
- `serde`: `dump` stores `_constructor.key` for classes that declare their own key; `load` finds classes by key with a name-based fallback for custom expressions

Convention documented in `CONVENTION.md`.
