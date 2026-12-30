# sqlingo

## 0.17.2

### Patch Changes

- 9b2c09e: fix: replace `constructor.name` with stable `.key` / `DIALECT_NAME` throughout
  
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

## 0.17.1

### Patch Changes

- 2776bb6: Port incomplete changes from version 30.7.0

## 0.17.0

### Minor Changes

- 6de1e9a: Mirror sqlglot 30.7.0
  
  - feat(optimizer): canonicalize internal query names
  - feat(duckdb): transpilation support for STRTOK_TO_ARRAY and HEX_ENCODE
  - feat(snowflake): transpilation support for UUID_STRING and DuckDB list/list_distinct
  - feat(oracle): support LISTAGG ON OVERFLOW and FORMAT JSON for JSON_TABLE
  - feat(hive): register NAMED_STRUCT in parser so struct fields annotate
  - feat(exasol): transpile USE/OPEN SCHEMA and SHOW TABLES to system-table query
  - feat(duckdb): support arbitrarily many args in JSONArray
  - feat(duckdb): mark DECOMPRESS_BINARY and DECOMPRESS_STRING as unsupported
  - feat(mysql): support DROP PRIMARY KEY and SHOW TABLES IN <schema>
  - feat(redshift): support APPROXIMATE PERCENTILE_DISC round-trip
  - fix(presto): generate SUBSTR instead of SUBSTRING for Substr expr
  - fix(clickhouse): apply version-aware unit lowercase to DateTrunc
  - fix(postgres): TRIM with UNNEST and ORDINALITY
  - fix(optimizer): qualify (UN)PIVOT on CTE sources; EXPLODE qualify and annotate; handle ColumnDef in typed table alias columns; robust scope for UDTF
  - fix(parser): robust CONCAT_WS; FROM with JOIN subqueries
  - fix(generator): do not indent newlines within identifiers in pretty mode
  - fix(mysql): accept quoted charset in USING; full MODIFY COLUMN support
  - refactor: map duckdb LIST to ArrayAgg; add fromStr constructor for datatypes


## 0.16.3

### Patch Changes

- 86761ef: Port upstream sqlglot 30.6.0:
  
  - fix(postgres): support dotted (schema-qualified) function names in `CREATE TRIGGER ... EXECUTE FUNCTION` DDL
  - refactor(executor): extract JavaScript code generator into `src/generators/javascript.ts`

## 0.16.2

### Patch Changes

- Upgrade dependencies: vite 8, vitest 5.1, typescript 7, tsup 9, typerighter 0.76. Switch DTS generation from rollup-plugin-dts to tsc --emitDeclarationOnly for TypeScript 7 compatibility.

## 0.16.1

### Patch Changes

- 14985ff: Bump transitive dependencies for security fixes: cross-spawn (#98, #101, #102), minimatch (#95, #99), terser (#100), esbuild (#21), dompurify (#103, #104, #105, #106, #107, #108, #109), postcss, ws, brace-expansion.

## 0.16.0

### Patch Changes

- 1d137a9: Fix issue #60: Postgres `CREATE TRIGGER ... EXECUTE FUNCTION` now parses schema-qualified function names like `public.f()`. Forward-port of upstream sqlglot `8e5e2557c` (v30.10.0).
- 96108f8: - Export the optimizer (including the scope API, `RULES`, `qualify`, and all individual rules) as `sqlingo/optimizer` (#61)
  - Fix `Scope.selectedSources` for sources named like `Object.prototype` members (e.g. `constructor`)
  - Remove a leftover debug `console.log` in raw string generation

## 0.15.2

### Patch Changes

- 9e66f11: Fix issue #58

## 0.15.1

### Patch Changes

- 15c6a06: Fix issue #51
  
  - Use stable class identifier internally when specifying dialects
  - Fix MySQL UNIQUE (col) transpiling to UNIQUE (col NULLS FIRST)

## 0.15.0

### Minor Changes

- 4321928: Sync upstream sqlglot to v30.5.0
  
  **DuckDB**
  
  - Add `$` as a single-token identifier character (`VAR_SINGLE_TOKENS`)
  - Add `JSON_ARRAY` parser mapping to `JsonArrayExpr`
  - Add unsupported-function stubs with warnings: `ENCRYPT`, `DECRYPT`, `DECRYPT_RAW`, `ENCRYPT_RAW`, `PARSE_URL`, `PARSE_IP`, `SOUNDEX`, `ARRAY_UNION_AGG`
  - Add `STUFF` transpilation: binary branch uses `UNHEX(STUFF(HEX(...)))`, non-binary branch uses `CONCAT`/`SUBSTRING`
  - Add `SUBSTRING` transpilation for Snowflake zero-indexed `SUBSTR` (adjusts start/length to 1-based DuckDB semantics)
  - Add `JAROWINKLER_SIMILARITY` transpilation to `JARO_WINKLER_SIMILARITY` with optional `* 100` integer-scale cast
  - Add `BYTE_LENGTH` transpilation: wraps text args with `ENCODE` before `OCTET_LENGTH`
  - Add `REDUCE` transpilation to `list_reduce` (drops unsupported `finish` arg, sets colon-style lambda)
  
  **Snowflake**
  
  - Add `integerScale: true` flag on `JAROWINKLER_SIMILARITY` so DuckDB output multiplies by 100
  - Add `SUBSTR` function parser that sets `zeroStart: true` on `SubstringExpr`
  - Map `DataTypeExprKind.JSON` to `VARIANT` in type mapping
  - Transpile `JsonArrayExpr` to `TO_VARIANT(ARRAY_CONSTRUCT(...))`
  
  **BigQuery**
  
  - Add `FOR SYSTEM TIME` (space-separated) as an alias for `FOR SYSTEM_TIME` token
  
  **Databricks**
  
  - Add `IFF` as a synonym for `IF` (normalizes to `IF` on output, `IFF` on Snowflake)
  - Add `TRY_DIVIDE` parser mapping (inherits from Spark)
  
  **Spark**
  
  - Add `TRY_DIVIDE` parser mapping and generator transform
  
  **Exasol**
  
  - Add `MINUS` as a tokenizer alias for `EXCEPT`

### Patch Changes

- 4321928: Sync upstream sqlglot v30.5.0 tests and fix bugs
  
  - Port all missing v30.5.0 test cases across all dialect files
  - Fix generator `EXCLUDE` bug: pass `undefined` as first arg to `this.expressions()` instead of object
  - Fix `renameindexSql` -> `alterRenameIndexSql` method name mismatch
  - Fix `InvisibleColumnConstraintExpr` missing empty `requiredArgs` override
  - Fix `unnestGenerateDateArrayUsingRecursiveCte` to use `DateAddExpr` instead of `AnonymousExpr`
  - Add `ALL` to `JoinExprKind` enum for ClickHouse ALL JOIN support
  - Fix `parseDictProperty` to use `parseFunction() || parsePrimaryOrVar()`
  - Sync 3 optimizer fixture files from upstream
  - Add new test methods: `testMaxNodes`, `testGetOrRaise`, `testCompareDialects`, `testCompareDialectVersions`, `testReservedKeywords`, `testCount`, `testDistinctOn`, `testGenerateDateArray`

## 0.14.0

### Minor Changes

- 67f3e7f: Sync upstream sqlglot to v30.4.0
  
  **DuckDB**
  
  - Add transpilation support for Snowflake `COLLATE` function: drops default specifiers (`cs`, `as`, `ps`), warns on unsupported ones, and passes remaining specifiers through
  - Add transpilation support for `RTRIMMED_LENGTH(x)` as `LENGTH(RTRIM(x))`
  - Add `CONCAT_WS` binary type handling using `||` operator
  
  **Snowflake**
  
  - Fix `HANDLER` property to emit `HANDLER = 'fn'` syntax (was missing `=`)
  - Fix `CONCAT_WS` NULL semantics: wrap in `CASE WHEN ... IS NULL THEN NULL ELSE ... END` when transpiling to DuckDB
  
  **TSQL**
  
  - Fix `SELECT TOP (subquery)` parsing to support subquery expressions inside parentheses
  
  **Core**
  
  - Fix `CONCAT_WS` NULL semantics for `CONCAT_COALESCE` dialects: wrap in CASE expression returning NULL if any input is NULL

## 0.13.0

### Minor Changes

- cd0c344: Sync upstream sqlglot to v30.3.0
  
  **BigQuery**
  
  - `AI.FORECAST(TABLE table, ...)` function is now parsed and generated
  - `AI.GENERATE_TEXT`, `AI.GENERATE_TABLE`, `AI.GENERATE_BOOL`, `AI.GENERATE_INT`, `AI.GENERATE_DOUBLE` with `MODEL`-first signature are now parsed and generated
  - Nested `SELECT` queries inside `EXPORT DATA` statements are now parsed correctly
  - Pipe syntax `DISTINCT` is now parsed and generated correctly
  - JSON path keys now support hyphens, numbers, and a single trailing dot as a wildcard
  
  **DuckDB**
  
  - `TRY_PARSE_JSON` is now transpiled correctly
  - DuckDB table functions are now supported
  - `LEFT`/`RIGHT` from Snowflake are now transpiled to `SUBSTR`/`SUBSTRING`
  - `COMPRESS` is marked as unsupported (raises `UnsupportedError`)
  - `COLLATION` function is now supported
  - `BIT_LENGTH` on binary types is transpiled to `BYTE_LENGTH * 8`
  - `CHR` with a float argument now casts to `INT` before calling `CHR`
  - `STRPOS`/`POSITION` with binary haystack/needle now converts to hex strings before searching
  
  **Snowflake**
  
  - `STRIP_NULL_VALUE` is now transpiled correctly
  - `UNICODE` is now transpiled correctly
  - `TO_DECIMAL`, `TO_NUMBER`, and `NUMERIC` with scale/precision arguments are now transpiled correctly
  - `ROW ACCESS POLICY policy ON (cols)` on `CREATE VIEW`/`CREATE TABLE` is now parsed and generated
  
  **SQLite**
  
  - `PRAGMA` full syntax (with value assignment and function-call form) is now supported
  - `CREATE VIRTUAL TABLE ... USING module[(args)]` is now parsed and generated
  
  **PostgreSQL**
  
  - `date_add` / `date_sub` expressions with `INTERVAL` inputs are now transpiled correctly to DuckDB and other targets
  
  **Presto / Trino**
  
  - `eliminate_semi_and_anti_joins` optimizer rule now iterates over a copy of the join list, preventing mutation errors during optimization
  
  **Hive**
  
  - `CREATE FUNCTION ... USING JAR|FILE|ARCHIVE 'path'` is now parsed into `UsingProperty` AST nodes and round-trips correctly
  
  **Optimizer**
  
  - `simplify_ranges` now correctly handles negative constants in range comparisons

## 0.12.4

### Patch Changes

- 1238a6e: **PostgreSQL**

  - `PARTITION BY RANGE/LIST/HASH (col [COLLATE collation] [opclass], ...)` is now parsed correctly; partition columns may include an optional collation and opclass after the column name without causing a parse error

  **T-SQL**

  - `INDEX [name] [UNIQUE] [CLUSTERED|NONCLUSTERED] (cols)` inline inside `CREATE TABLE` is now parsed as `IndexExpr` instead of being misclassified as a column definition

  **Base Parser**

  - `consumeDeferrable` now correctly consumes `INITIALLY DEFERRED` or `INITIALLY IMMEDIATE` after `NOT DEFERRABLE`, preventing leftover tokens from causing downstream parse failures
  - `INT ARRAY` (keyword-form array without brackets) no longer consumes the following comma, fixing parse errors on columns defined after an `INT ARRAY` column

## 0.12.3

### Patch Changes

- 3ac4745: **MySQL**

  - Column constraints now accept `COLUMN_FORMAT`, `STORAGE`, `INVISIBLE`, and `VISIBLE` modifiers, which are silently consumed and no longer cause parse errors
  - `UNIQUE [KEY|INDEX] [name] [USING type] (cols) [USING type]` inside `CREATE TABLE` is now parsed correctly, supporting optional key name, pre- and post-column `USING` clause, and `KEY`/`INDEX` synonyms

  **Oracle**

  - `CONSTRAINT STATE` clauses (`RELY`, `NORELY`, `ENABLE`, `DISABLE`, `VALIDATE`, `NOVALIDATE`, `[NOT] DEFERRABLE [INITIALLY DEFERRED|IMMEDIATE]`) are now consumed after column constraints, table constraints, and `CREATE/ALTER` constraints
  - `LONG RAW` is now recognized as a valid data type
  - `INTERVAL YEAR|DAY|MONTH|SECOND [(precision)] TO YEAR|DAY|MONTH|SECOND [(precision)]` interval types are now parsed
  - Oracle storage properties with balanced parentheses (e.g. `STORAGE (...)`, `HEAP (...)`) are now consumed correctly via `consumeBalancedParens`

  **PostgreSQL**

  - `[NOT] DEFERRABLE [INITIALLY DEFERRED|IMMEDIATE]` is now consumed after column constraints, NOT NULL constraints, key constraint options (`USING INDEX [TABLESPACE]`, `INCLUDE (...)`), and table constraints
  - `USING INDEX [TABLESPACE name]` and `INCLUDE (cols)` inside key constraint options are now handled

  **Base Parser**

  - Added `protected consumeDeferrable()`: shared helper for `[NOT] DEFERRABLE [INITIALLY DEFERRED|IMMEDIATE]` -- used by both Oracle and PostgreSQL dialects, removing duplication
  - Added `protected skipBalancedParens()`: shared depth-counting parenthesis skip helper, used by Oracle
  - `CREATE TEMPORARY TABLE ... LOCAL` is now handled via a `LOCAL` property keyword
  - `IndexExprArgs` gains `params` and `using` fields
  - `ReferenceExprArgs` gains `options: (Expression | string)[]` to carry `ON DELETE`/`ON UPDATE` action strings

## 0.12.2

### Patch Changes

- c40f2cf: - fix(tsql): handle ALTER TABLE ADD DEFAULT expr FOR col
  - Supports both bare values and parenthesized values
  - Supports ADD CONSTRAINT name DEFAULT expr FOR col variant

## 0.12.1

### Patch Changes

- 85fe775: Avoid infinite loop in parseNewlineDelimited when encountering syntax errors

## 0.12.0

### Minor Changes

- cfab273: Experimental: Allows parsing newline delimited statements

## 0.11.2

### Patch Changes

- 7fd5d09: - fix(mysql): handle CONSTRAINT name PRIMARY KEY key_name USING HASH (cols) syntax
  - Supports optional index name and USING method before column list in PRIMARY KEY constraints
  - Previously threw ParseError, now parses correctly as CreateExpr

## 0.11.1

### Patch Changes

- 04afc60: - fix(oracle): handle NOT NULL ENABLE/DISABLE/VALIDATE/NOVALIDATE constraint modifiers
  - Previously threw ParseError, now parses correctly as CreateExpr
  - fix(oracle): handle CREATE BITMAP INDEX
  - fix(oracle): handle CREATE INDEX ... REVERSE
  - fix(oracle): handle ALTER TABLE MODIFY col NOT NULL/DEFAULT/NULL/type
    - Supports both unwrapped and parenthesized forms
    - Uses MODIFY (not MODIFY COLUMN) in Oracle output
  - fix(mysql): handle CREATE FULLTEXT INDEX and CREATE SPATIAL INDEX
  - fix(mysql): handle ALTER TABLE ADD CHECK (unnamed, without CONSTRAINT keyword)
  - fix(mysql): handle ADD FOREIGN KEY index_name (cols) REFERENCES syntax
  - fix(mysql): handle CREATE TYPE ... AS ENUM (previously only worked in Postgres dialect)
  - fix(mysql): handle CREATE INDEX ... (cols) USING BTREE/HASH (USING after column list)
  - fix(postgres): handle ALTER TABLE ADD CHECK (unnamed)
  - fix(postgres): handle CREATE INDEX ... (cols) USING btree (USING after column list)
  - fix(tsql): handle ALTER TABLE WITH NOCHECK ADD CONSTRAINT
  - test: add regression tests for all custom fixes across mysql, postgres, oracle, tsql
  - All custom fixes are marked with FIXME for removal when upstream sqlglot adds support

## 0.11.0

### Minor Changes

- ee3aeb9: - fix(postgres): port CREATE TYPE AS ENUM / composite type parsing from upstream sqlglot
  - fix(mysql): port MODIFY COLUMN parsing and generation from upstream sqlglot
    - Added ModifyColumnExpr expression class and SUPPORTS_MODIFY_COLUMN generator flag
  - fix(mysql): port ALTER TABLE AUTO_INCREMENT / COMMENT parsing from upstream sqlglot
  - fix(oracle): handle NOT NULL ENABLE/DISABLE/VALIDATE/NOVALIDATE constraint modifiers
    - Previously threw ParseError; now parses correctly as CreateExpr
    - Custom fix (upstream sqlglot has the same bug), marked with FIXME
  - fix(parser): move ColumnPosition (FIRST/AFTER) parsing from parseAddColumn into parseColumnDef
  - fix(postgres): add TokenType.TYPE to CREATABLES and Postgres keywords
  - test: add regression tests for all fixed limitations (postgres, mysql, tsql, oracle)

## 0.10.1

### Patch Changes

- 7d3a078: Update tracked sqlglot version

## 0.10.0

### Minor Changes

- 91cbb72: - Add missing dialect test methods:
  - Sync to sqlglot 30.1.0:
    - fix(optimizer): enhance simplify_parens to handle additional parent types
    - fix(optimizer): qualify column named END
    - feat(redshift): support for TEXTLEN function
    - fix(clickhouse): UUID property
    - fix(optimizer): fix correlated subquery
    - feat(duckdb): add transpilation support for check_json function
    - feat(optimizer): annotate types for ORDER BY alias references
    - test: add correlated subquery scope tests
    - feat(duckdb): fix REGEXP / REGEXP_LIKE transpilation from Snowflake to DuckDB
    - feat(duckdb): add tests for NOT RLIKE full match semantics
    - feat(postgres): handle non-literal interval values in datetime addition
    - fix(mysql): fix crash when transpiling IGNORE/RESPECT NULLS
    - feat(duckdb): add transpilation support for ARRAY_UNIQUE_AGG function
    - fix: handle pipe operator after subquery closes
    - fix(bigquery): support parentheses for CAST FORMAT syntax
    - feat(duckdb): do not issue CREATE unsupported iceberg property warning
    - feat(duckdb): support the full SHOW TABLES syntax spec
    - test: add postgres, redshift tests for SIMILAR TO ESCAPE
    - feat(snowflake): support SHOW ICEBERG TABLES
    - feat(snowflake): support DROP ICEBERG TABLE
    - feat(snowflake): support ALTER ICEBERG TABLE
    - feat(duckdb): add transpilation support for ILIKE ANY, LIKE ANY/ALL with ESCAPE

## 0.9.0

### Minor Changes

- 1fb6cd0: - Sync to sqlglot version 30.0.3
  - fix(duckdb): FROM pipe syntax in subquery
  - fix: escape comment markers in sanitize_comment for all dialects
  - fix(expressions): restore Expression.alias for non-Identifier alias nodes
  - feat(duckdb): add transpilation support for ARRAY_TO_STRING function
  - fix(parser): ARRAY_INTERSECT builder, UNIQUE constraint, lineage error message
  - perf: optimize parser for nested function calls (parse_atom fast path, TYPED_LAMBDA_ARGS)
  - perf: inline token parsing in parseDisjunction/Conjunction/Equality/Comparison/Exponent
  - feat(snowflake): support transpilation of STRTOK to duckdb
  - feat(duckdb): add transpilation support for neg position args for CHARINDEX
  - fix(clickhouse): lowercase dateTrunc units for versions before 23.12
  - perf: optimize parser fast path for simple table references
  - fix: match Python ifSql (remove parent check), hoist STRTOK_TEMPLATE, remove dead parseTokens
  - fix: add missing tests (lineage error, ARRAY_INTERSECT read, ifSql regression), fix DTS build

## 0.8.0

### Minor Changes

- 98bee52: - 4f36310: Sync to sqlglot v30.0.0:
  - feat: support multi-word DESCRIBE kinds in Snowflake (DYNAMIC TABLE, MASKING POLICY, API INTEGRATION, etc.)
  - feat(duckdb): ARRAY_SORT, ARRAY_SLICE, ARRAY_INTERSECTION/EXCEPT bag/set semantics, ARRAYS_OVERLAP, SPLIT_PART, MAP_INSERT, MAP_PICK, RANDOM, DATE_TRUNC week start, IGNORE NULLS in AGG FUNC, GROUPS window frame, TO_VARIANT
  - feat(snowflake): window frame for ranking functions, positional GENERATOR args, TO_GEOGRAPHY/TO_GEOMETRY as Cast, SPLIT NULL/empty separator, JSON path dynamic brackets, ARRAY_SORT with nulls
  - feat(clickhouse): DETACH, combined aggregate functions (multi-suffix), cityHash64, ASSUME/CHECK constraints, dotcolon JSON array types, nested field INSERT, ArrayDistinct, ANY/ALL joins
  - feat: consolidate SecurityProperty into SqlSecurityProperty with MySQL locateProperties
  - feat(hive/spark): IGNORE NULLS boolean arg, dash in JSON path, RECURSIVE CTEs
  - feat: parser fast path for column reference parsing
  - fix: Athena kind case mismatch, Oracle InOutColumnConstraint.pop(), Spark DECLARE_DEFAULT_ASSIGNMENT, WindowSpecExpr type-only import, ClickHouse parseDefiner override
  - fix: optimizer pushdown_dnf forward-reference guard, qualify_tables FQN alias mapping, unnest_subqueries crash

## 0.7.1

### Patch Changes

- b453c63: Sync to sqlglot 29.0.1:
  - feat(duckdb): support GET_CURRENT_TIME() mapping to CURRENT_TIME
  - reorder JARO_WINKLER_SIMILARITY alphabetically in DuckDB FUNCTIONS

## 0.7.0

### Minor Changes

- a87134d: Minification mangles class names, causing emitted SQL to be gibberish

## 0.6.1 (retracted)

### Patch Changes

- e6fdbfa: Update new API in readme

## 0.6.0 (retracted)

### BREAKING CHANGES

- Dialect imports no longer auto-register via side effects. Pass dialect classes directly or call `Dialect.register()` explicitly:

  ```ts
  // Before (v0.5.0)
  import "sqlingo/mysql";
  parse("SELECT 1", { read: "mysql" });

  // After (v0.6.0) - preferred: pass class directly
  import { MySQL } from "sqlingo/mysql";
  parse("SELECT 1", { read: MySQL });

  // After (v0.6.0) - opt-in string lookup
  import { Dialect } from "sqlingo";
  import { MySQL } from "sqlingo/mysql";
  Dialect.register(MySQL);
  parse("SELECT 1", { read: "mysql" });
  ```

- `Dialect.register()` signature changed from `register(name, class)` to `register(...classes)`.

### Minor Changes

- 625fb15: Fix circular imports leading to unusability
- Side-effect-free API surface enables tree shaking
- Package marked with `"sideEffects": false`

### Patch Changes

- Resolve all 44 failing dialect tests ported from sqlglot v29.0.0 (MySQL, BigQuery, Trino, Databricks, SingleStore, Doris, StarRocks, Drill, Druid, Solr)
- Fix generator method dispatch casing (`dPipeSql`, `atTimeZoneSql`, `regexpExtractAllSql`, `startsWithSql`) and `ExpressionKey.STARTS_WITH` enum value to match camelCase convention
- Fix `ORIGINAL_KEYWORDS` convention in Spark/Drill tokenizers, preventing `@cache` inheritance bugs for subclass dialects (e.g. Databricks VOID keyword)
- Fix `renameFunc` to mirror sqlglot's `*flatten(expression.args.values())`
- Fix `groupConcatSql` dialect-aware generation and `sep: null` semantics (Python `None` vs JS `undefined`)
- Fix `pivotAliasSql` to use `toIdentifier()` for numeric alias quoting without mutating shared AST
- Fix `unixDateSql` to route through dialect generators via `DateDiffExpr` instead of raw string
- Fix DuckDB `trimSql` BLOB-to-TEXT wrapping, `unnestSql` AS keyword, `numberToStrSql` culture check
- Fix `explodeProjectionToUnnest`: correct `BracketExpr` indexing, `func()` expression building, `offset: 1` for BigQuery `SAFE_ORDINAL`
- Fix BigQuery `arrayContainsSql` (`LiteralExpr` not `IdentifierExpr`), ML function kwargs snake-to-camelCase, `buildJsonStripNulls` kwargs, jsonpath `VAR_TOKENS` for hyphenated keys
- Fix `analyzeSql` clause ordering, `introducerSql` prefix, `boolXorSql` template literal, `ShaLLOW` typo, `sqlName()` call
- Fix `annotateTypes` to preserve `CastExpr` natural type (not overwrite with `UNKNOWN`), add `INVERSE_FORMAT_TRIE` for format roundtrip
- Fix MySQL `ESCAPE_FOLLOW_CHARS` static, escape string handling, `timestampTruncSql` quotes, `TO_DAYS` paren, `CharacterSet` default
- Fix expression `argOrder` for `GapFillExpr`, `TimeStrToTimeExpr`, `TimeExpr`, `RegexpExtractAllExpr`
- Fix Snowflake inverse time mapping (`mmmm`/`mon`), SingleStore WEEKDAY/Repeat/IsAscii, StarRocks `createSql`, Doris partition parsing/property quoting, Oracle `ON_CONDITION_EMPTY_BEFORE_ERROR`
- Fix `subsecondPrecision` to use regex instead of Luxon for space-separated timestamps
- Add missing `register()` on `ExplodeOuterExpr`, `PosexplodeOuterExpr`, `ApproxQuantileExpr`, `ArrayExceptExpr`, `JsonArrayExpr.fromArgList`, `JsonbContainsExpr`, `JsonArrayContainsExpr`, `AndExpr`, `OrExpr`, `XorExpr`
- Add `TsOrDsAddExpr` type annotation in Spark2/Hive typing for `ADD_MONTHS` transpilation
- Fix test porting issues: BigQuery byte strings, MySQL escape sequences, raw string newlines, hex byte chars, bracket assertions, `from_` to `from` property access

## 0.5.0 (retracted)

### Minor Changes

- 920aef4: Sync to sqlglot 29.0.0

## 0.4.2 (retracted)

### Patch Changes

- cd3a34c: Bump deps to resolve dependabot security alerts: `vite` ^8.0.10 to ^8.1.0, `dompurify` override to ^3.4.11, add `ws` ^8.21.0 and `js-yaml` ^4.2.0 overrides
- f0d9075: Override read-yaml-file to fix changeset js-yaml compatibility

## 0.4.1 (retracted)

### Patch Changes

- 13e61b1: Fix various porting bugs in BigQuery, DuckDB, ClickHouse, and other dialects. All tests are now passing.

## 0.4.0 (retracted)

### Minor Changes

- ec190bb: Add missing snowflake, presto, clickhouse tests and fix various bugs related to them (undiscovered before). The work is still in progress as not 100% tests are passing yet
- 7ad6584: Annotate FORMAT_STRING(expr) for Spark ([upstream commit](https://github.com/tobymao/sqlglot/commit/1418494f777358f4b6bd1e05ee5cb02591d92c74))
- 7ad6584: Add numeric TRUNC output for additional dialects: ClickHouse, Presto, Hive, SQLite ([upstream commit](https://github.com/tobymao/sqlglot/commit/ff1fd521147cb66acc36f2da7b1590d9e7f8140f))

## 0.3.2 (retracted)

### Patch Changes

- 92777d6: Update README.md copywriting

## 0.3.1 (retracted)

### Patch Changes

- Pin upstream sqlglot to 87250100 to include exp.Trunc for numeric truncation

## 0.3.0 (retracted)

### Minor Changes

- cdd20a2: Bump vitest to 4.1.0 & pin vite to 7.3.5 (to support esm decorators)
- 067de4d: Reorganize the packages to split the lockfile of playground from the sqlingo package

## 0.2.3 (retracted)

### Patch Changes

- e9855e1: Sync with [sqlglot@28.10.1](https://github.com/tobymao/sqlglot/pull/7032)
  - Support missing meta when updating position metadata for an expression ([sqglot#7032](https://github.com/tobymao/sqlglot/pull/7032))

## 0.2.2 (retracted)

### Patch Changes

- 98abe58: Guard against prototype-polluting assignment in `Expression.setArgKey` [#2](https://github.com/huydo862003/sqlingo/pull/2)

## 0.2.1 (retracted)

### Patch Changes

- 7c03a7e:
  - Update `dompurify` from 3.2.7 to 3.4.2 to resolve vulnerability issues [#1](https://github.com/huydo862003/sqlingo/pull/1)
  - Update `picomatch` from 2.3.1 to 4.0.4 to resolve vulnerability issues [#1](https://github.com/huydo862003/sqlingo/pull/1)
  - Update `postcss` from 8.5.8 to 8.5.14 to resolve vulnerability issues [#1](https://github.com/huydo862003/sqlingo/pull/1)

## 0.2.0 (retracted)

### Minor Changes

- 62626fd: Complete AI migration. Most code are human-generated now.

## 0.1.7 (retracted)

### Patch Changes

- 29256e1: Fix vulnerability issues
- b4924ce: Bump flatted to 3.4.2 to fix vulnerability issue

## 0.1.6 (retracted)

### Patch Changes

- 8967932: Fix copywriting of README

## 0.1.5 (retracted)

### Patch Changes

- Redesign homepage with genuix design system; bump to v0.1.5.

## 0.1.4 (retracted)

### Patch Changes

- 1ad4d3e: (fck-AI-slop) Migrating from AI slops

## 0.1.3 (retracted)

### Patch Changes

- 6aeadaa: Add disclaimer about AI usage

## 0.1.2 (retracted)

### Patch Changes

- a0cbe60: Add warnings to npm doc page

## 0.1.1 (retracted)

### Patch Changes

- c90ac1e: Update API doc for npm package

## 0.1.0 (retracted)

### Minor Changes

- Add lazy dialect entrypoints (`sqlingo/postgres`, `/mysql`, `/tsql`, `/mssql`, etc.). Import core without loading any dialect; register only what you need.

## 0.0.5 (retracted)

### Patch Changes

- dc5780a: Update copywriting

## 0.0.4 (retracted)

### Patch Changes

- 4667ffe: Update README

## 0.0.3 (retracted)

### Patch Changes

- cdf377d: Include CHANGELOG.md to package

## 0.0.2 (retracted)

### Patch Changes

- Add GitHub repository info to package.json
- Add npm-specific README with usage guide and copyright notice

## 0.0.1 (retracted)

### Patch Changes

- First alpha version
