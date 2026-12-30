# Convention

This document describes the conventions used when porting SQLGlot (Python) to sqlingo (TypeScript). It is intended to help contributors understand the mapping decisions and avoid common pitfalls.


## Naming Conventions

We follow TypeScript conventions: camelCase for variables and functions, PascalCase for classes and types.

### Expression Classes

Use PascalCase with an `Expr` suffix:

| Wrong | Correct |
|---|---|
| `SHA2Expr` | `Sha2Expr` |
| `MD5DigestExpr` | `Md5DigestExpr` |
| `SHAExpr` | `ShaExpr` |
| `JSONExtractExpr` | `JsonExtractExpr` |

## Mirror Guide

### Multi-inheritance

Python uses multiple inheritance heavily. In TypeScript, use `multiInherit()`.

- `super` only calls the direct superclass's constructor: Python's MRO-based `__init__` chaining does not carry over.
- `instanceof` checks work correctly for all inherited classes when using `multiInherit`.

### Class Attributes

Python class attributes (defined at the class body level) become `@cache` static getters in TypeScript.

```ts
class MyDialect extends Dialect {
  @cache
  static get KEYWORDS() { return { ...super.KEYWORDS, ... }; }
}
```

Circular references are common across dialects. Lazy getters defer initialization and break the cycle.

Class attributes must be immutable. Never mutate a cached static getter's return value: it is shared across all callers.

### `None` to `undefined`

In our convention, Python's `None` is mapped to `undefined` in TypeScript.

SQLGlot sometimes explicitly passes `None` to override a default parameter. In TypeScript, passing `undefined` will fall back to the default value, which is a different behavior. You must explicitly pass a falsy value (e.g., `null` or `false`) in these cases to replicate the Python behavior.

> Note: Using `null` instead of `undefined` for explicit "no value" cases may be cleaner and avoids this pitfall. However, this is currently just a consideration, as I hate `null`s because it can be a source of inconsitencies when no proper convention is put out.

### Metaclasses as `@cache` Static Getters

Python metaclasses often perform computed logic on class construction (e.g., merging dicts from parent classes). In TypeScript, simulate this with `@cache` static getters that use `this` to access subclass overrides: this mimics metaclass "leaking" into subclasses via inheritance.

When a property needs both the original and merged versions, use `ORIGINAL_<NAME>` and `<NAME>`:

| Python | TypeScript |
|---|---|
| `KEYWORDS` (merged by metaclass) | `ORIGINAL_KEYWORDS` (raw) + `KEYWORDS` (merged, `@cache` getter) |
| `TRANSFORMS` (merged by metaclass) | `ORIGINAL_TRANSFORMS` (raw) + `TRANSFORMS` (merged, `@cache` getter) |

### Option Objects Instead of Positional Parameters

Python uses keyword arguments and boolean flags as positional parameters. In TypeScript, use an options object instead:

```python
# Python
def parse_field(self, any_token=False, anonymous_func=False):
    ...
```

```ts
// TypeScript
parseField(options: { anyToken?: boolean; anonymousFunc?: boolean } = {}): ... {
  const { anyToken = false, anonymousFunc = false } = options;
  ...
}
```

This applies to all internal methods with optional boolean/config parameters. Call sites use `{ anyToken: true }` instead of positional `true`.

### Plain Objects Keyed by SQL Identifiers

Python dicts do not have prototype pollution. JavaScript `{}` does: `'constructor' in {}` is `true` because `Object.prototype.constructor` exists. This breaks any code that uses `in` to check whether a SQL identifier has been seen, since table or column names like `constructor`, `toString`, or `hasOwnProperty` collide with inherited properties.

When building a plain object keyed by SQL names (table names, column names, aliases), apply both defenses:

1. Create with `Object.create(null)` so the object has no prototype chain.
2. Check membership with `Object.hasOwn(obj, key)` instead of `key in obj`.

```ts
// Wrong
const seen: Record<string, boolean> = {};
if (name in seen) { ... }

// Correct
const seen: Record<string, boolean> = Object.create(null) as Record<string, boolean>;
if (Object.hasOwn(seen, name)) { ... }
```

Prefer `Map` when possible, since it has no prototype issue and clearer semantics. Use null-prototype objects only when the code mirrors upstream Python dicts that are accessed with bracket notation.

### Intentional Divergences

- **Generator dispatch cache** (upstream `38957ccd6`): Python pre-builds an `EXPR_CLASSES` registry and a unified dispatch table to avoid slow `getattr`. TypeScript keeps the two-step lookup (TRANSFORMS map then `${key}Sql` property access) because V8 already optimizes property lookups well.
- **`DType.into_expr()`** (upstream `247548f59`): Python adds a convenience method on the `DType` enum. TypeScript enums cannot have methods, so this would require a standalone helper function. Deferred as a convenience-only refactor touching 100+ call sites.

### Minification-safe Class Identification

Never use `constructor.name` or `ClassName.name` for logic. JavaScript minifiers rename class identifiers, so these values are unstable at runtime in minified builds.

**Expression classes** — use `_constructor.key` (the stable `ExpressionKey` enum string declared as `static key` on every `Expression` subclass):

```ts
// Wrong — breaks when minified
const typeName = func.constructor.name;
map.get(SomeFuncExpr.name);

// Correct — stable across minification
const typeName = func._constructor.key;
map.get(SomeFuncExpr.key);
```

**Dialect classes** — use `_constructor.DIALECT_NAME` (the stable string registered with the dialect registry):

```ts
// Wrong
this.constructor.name.toLowerCase()

// Correct
this._constructor.DIALECT_NAME.toLowerCase()
```

**Serde** (`dump`/`load`) — built-in expression classes declare their own `static key`, so `dump` stores `_constructor.key` and `load` looks up by key. Custom expressions that inherit rather than declare their own `key` fall back to `constructor.name` (kept stable by `keepNames: true` in tsup).

**`FuncExpr` subclasses** — `FuncExpr.sqlNames()` falls back to deriving the SQL name from the class name when `static _sqlNames` is not declared. This fallback is safe for built-in classes (the library uses `keepNames: true`) but breaks for consumer-defined `FuncExpr` subclasses in minified builds. Consumer code that extends `FuncExpr` must always declare `static _sqlNames`:

```ts
// Wrong — minification renames the class, breaking sqlNames()
class MyFuncExpr extends FuncExpr {
  static { this.register(); }
}

// Correct — explicit declaration is minification-safe
class MyFuncExpr extends FuncExpr {
  static _sqlNames = ['MY_FUNC'];
  static { this.register(); }
}
```
