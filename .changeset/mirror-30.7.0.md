---
"sqlingo": minor
---

Mirror sqlglot 30.7.0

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
