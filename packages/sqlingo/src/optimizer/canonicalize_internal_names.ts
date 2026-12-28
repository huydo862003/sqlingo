// https://github.com/tobymao/sqlglot/blob/main/sqlglot/optimizer/canonicalize_internal_names.py

import {
  nameSequence,
} from '../helper';
import type {
  Expression,
} from '../expressions';
import {
  AliasExpr,
  ColumnExpr,
  IdentifierExpr,
  LateralExpr,
  QueryExpr,
  SelectExpr,
  SetOperationExpr,
  SubqueryExpr,
  TableColumnExpr,
  UdtfExpr,
  UnnestExpr,
  CteExpr,
  WithExpr,
  toIdentifier,
} from '../expressions';
import {
  Scope,
  traverseScope,
  findAllInScope,
} from './scope';

function canon (ident: IdentifierExpr, name: string): void {
  ident.setArgKey('this', name);
  ident.setArgKey('quoted', true);
}

/**
 * Rewrite a query to a canonical structural form.
 *
 * Preserves data-contract names (base-table names and columns, table-function columns,
 * top-level output aliases) and canonicalizes internal names (table aliases, CTE/subquery
 * names, internal column aliases) to sequential _tN / _cN. For set operations the
 * top-level output is the leftmost leaf SELECT.
 *
 * Assumes the expression has already been processed by qualify (or equivalent),
 * so that columns are bound to sources and aliases exist on every projection /
 * subquery / CTE.
 */
export function canonicalizeInternalNames<E extends Expression> (expression: E): E {
  if (!(expression instanceof QueryExpr)) {
    return expression;
  }

  const outputScopeExprs = new Set<number>();
  const stack: Expression[] = [expression];

  while (stack.length) {
    const node = stack.pop()!;

    if (node instanceof SetOperationExpr) {
      stack.push((node.args.this as Expression).unnest());
      if (node.getArgKey('by_name')) {
        stack.push((node.args.expression as Expression).unnest());
      }
    } else {
      outputScopeExprs.add(node.id);
    }
  }

  const nextTable = nameSequence('_t');
  const nextColumn = nameSequence('_c');

  const scopeTable = new Map<number, string>();
  const scopeOutputs = new Map<number, Record<string, string>>();
  const tableColumns = new Map<number, Record<string, string>>();
  const udtfColumns = new Map<number, Record<string, string>>();
  const udtfAliases = new Map<number, Set<string>>();

  for (const scope of traverseScope(expression)) {
    const scopeExpr = scope.expression;
    const isOutputScope = outputScopeExprs.has(scopeExpr.id);

    const columnsBySource = new Map<string, (ColumnExpr | TableColumnExpr)[]>();

    for (const col of scope.columns) {
      const list = columnsBySource.get(col.table) ?? [];

      list.push(col);
      columnsBySource.set(col.table, list);
    }
    for (const tableCol of scope.tableColumns) {
      const list = columnsBySource.get(tableCol.name) ?? [];

      list.push(tableCol);
      columnsBySource.set(tableCol.name, list);
    }
    for (const star of scope.stars) {
      if (star instanceof ColumnExpr && star.table) {
        const list = columnsBySource.get(star.table) ?? [];

        list.push(star);
        columnsBySource.set(star.table, list);
      }
    }

    const tableMap = new Map<string, [string, string]>();
    const refCanonTaken = new Set<string>();

    for (const [
      sourceName,
      source,
    ] of scope.sources) {
      const sourceCols = columnsBySource.get(sourceName) ?? [];
      let aliasHolder: Expression | null = null;
      const isBaseSource = !(source instanceof Scope);

      let canonT: string;
      let nameMap: Record<string, string>;
      let childOutput: Record<string, string>;

      if (isBaseSource) {
        const tableExpr = source as Expression;

        canonT = scopeTable.get(tableExpr.id) ?? '';
        if (!canonT) {
          canonT = nextTable();
          scopeTable.set(tableExpr.id, canonT);
        }
        childOutput = {};
        nameMap = tableColumns.get(tableExpr.id) ?? {};
        tableColumns.set(tableExpr.id, nameMap);
      } else {
        const srcExpr = (source as Scope).expression;

        childOutput = scopeOutputs.get(srcExpr.id) ?? {};

        const parent = srcExpr.parent;

        if (parent instanceof CteExpr || parent instanceof SubqueryExpr) {
          aliasHolder = parent;
        } else if (
          parent instanceof SetOperationExpr
          && parent.parent instanceof CteExpr
          && parent.parent.parent instanceof WithExpr
          && (parent.parent.parent as WithExpr).args.recursive
        ) {
          aliasHolder = parent.parent;
        } else if ((source as Scope).isUdtf) {
          aliasHolder = srcExpr;
        }

        const isUdtfSource = aliasHolder === srcExpr;
        const tableKey = aliasHolder ? aliasHolder.id : (source as Scope).id;

        canonT = scopeTable.get(tableKey) ?? '';

        if (!canonT) {
          canonT = nextTable();
          scopeTable.set(tableKey, canonT);
        } else if (!isUdtfSource) {
          aliasHolder = null;
        }

        if (isUdtfSource) {
          nameMap = udtfColumns.get(srcExpr.id) ?? {};
          udtfColumns.set(srcExpr.id, nameMap);
        } else {
          nameMap = {};
        }
      }

      let refAlias: string;

      if (refCanonTaken.has(canonT)) {
        refAlias = nextTable();
      } else {
        refAlias = canonT;
        refCanonTaken.add(canonT);
      }

      tableMap.set(sourceName, [
        canonT,
        refAlias,
      ]);

      const declaredColumns = udtfAliases.get(isBaseSource ? -1 : ((source as Scope).expression.id));

      for (const srcCol of sourceCols) {
        if (srcCol instanceof TableColumnExpr) {
          canon(srcCol.args.this as IdentifierExpr, refAlias);
          continue;
        }

        const col = srcCol as ColumnExpr;
        const oldName = col.name;
        const preserveCol = isBaseSource || (
          declaredColumns !== undefined
          && !declaredColumns.has(oldName)
          && !(oldName in childOutput)
        );
        let canonCol = nameMap[oldName];

        if (canonCol === undefined) {
          canonCol = preserveCol ? oldName : childOutput[oldName] ?? nextColumn();
          nameMap[oldName] = canonCol;
        }

        if (!preserveCol) {
          canon(col.args.this as IdentifierExpr, canonCol);
        }

        const tableId = col.getArgKey('table') as IdentifierExpr | undefined;

        if (tableId) {
          canon(tableId, refAlias);
        }
      }

      if (aliasHolder) {
        const alias = aliasHolder.getArgKey('alias') as AliasExpr | undefined;

        if (alias) {
          if (alias.args.this instanceof IdentifierExpr) {
            canon(alias.args.this as IdentifierExpr, canonT);
          }
          if (alias.columns?.length) {
            alias.setArgKey('columns', alias.columns.map((c) => {
              const colName = (c as Expression).name;

              return toIdentifier(nameMap[colName] ?? colName, {
                quoted: (c as Expression).getArgKey('quoted') as boolean,
              });
            }));
          }
        }

        const unnestNode = aliasHolder instanceof LateralExpr ? aliasHolder.args.this : aliasHolder;

        if (unnestNode instanceof UnnestExpr) {
          const offsetId = unnestNode.getArgKey('offset') as IdentifierExpr | undefined;

          if (offsetId instanceof IdentifierExpr && offsetId.name in nameMap) {
            canon(offsetId, nameMap[offsetId.name]!);
          }
        }
      }
    }

    for (const pivot of scope.pivots) {
      const pivotAlias = pivot.getArgKey('alias') as AliasExpr | undefined;

      if (!pivotAlias || !(pivotAlias.args.this instanceof IdentifierExpr)) continue;
      const pivotCols = columnsBySource.get((pivotAlias.args.this as IdentifierExpr).name);

      if (!pivotCols?.length) continue;

      const canonT = nextTable();

      canon(pivotAlias.args.this as IdentifierExpr, canonT);

      for (const pivotCol of pivotCols) {
        const tableId = (pivotCol as Expression).getArgKey('table') as IdentifierExpr | undefined;

        if (tableId) {
          canon(tableId, canonT);
        }
      }
    }

    for (const table of scope.tables) {
      const entry = tableMap.get(table.aliasOrName);

      if (!entry) continue;
      const [
        sourceCanon,
        refAlias,
      ] = entry;

      if (table.args.this instanceof IdentifierExpr && !table.getArgKey('db')) {
        canon(table.args.this as IdentifierExpr, sourceCanon);
      }

      const alias = table.getArgKey('alias') as AliasExpr | undefined;

      if (alias) {
        if (alias.args.this instanceof IdentifierExpr) {
          canon(alias.args.this as IdentifierExpr, refAlias);
        }
        if (alias.columns?.length) {
          const tc = tableColumns.get(table.id) ?? {};

          alias.setArgKey('columns', alias.columns.map((c) => {
            const colName = (c as Expression).name;

            return toIdentifier(tc[colName] ?? colName, {
              quoted: (c as Expression).getArgKey('quoted') as boolean,
            });
          }));
        }
      }
    }

    const outputMap: Record<string, string> = {};

    if (scopeExpr instanceof SelectExpr) {
      for (const sel of scopeExpr.selects) {
        if ((sel instanceof AliasExpr || sel instanceof SubqueryExpr) && sel.alias) {
          const oldAlias = sel.alias;
          let newName: string;

          if (isOutputScope) {
            newName = oldAlias;
          } else {
            newName = nextColumn();
            sel.setArgKey('alias', toIdentifier(newName, {
              quoted: true,
            }));
          }
          outputMap[oldAlias] = newName;
        }
      }
    } else if (scopeExpr instanceof SetOperationExpr && scope.unionScopes?.length) {
      const leftOut = scopeOutputs.get(scope.unionScopes[0].expression.id) ?? {};

      Object.assign(outputMap, leftOut);
      if ((scopeExpr as SetOperationExpr).getArgKey('by_name')) {
        const rightOut = scopeOutputs.get(scope.unionScopes[1].expression.id) ?? {};

        for (const [
          k,
          v,
        ] of Object.entries(rightOut)) {
          if (!(k in outputMap)) outputMap[k] = v;
        }
      }
    } else if (scopeExpr instanceof UdtfExpr) {
      udtfAliases.set(scopeExpr.id, new Set(
        scopeExpr.selects.filter((col) => col.parent).map((col) => col.name),
      ));
      if (scopeExpr instanceof LateralExpr && scopeExpr.args.this instanceof SubqueryExpr) {
        const innerOut = scopeOutputs.get((scopeExpr.args.this as SubqueryExpr).unnest().id) ?? {};

        Object.assign(outputMap, innerOut);
      }
    }

    scopeOutputs.set(scopeExpr.id, outputMap);

    for (const col of findAllInScope(scopeExpr, [ColumnExpr])) {
      if (!col.table && col.name in outputMap) {
        canon(col.args.this as IdentifierExpr, outputMap[col.name]!);
      }
    }

    if (scopeExpr instanceof SetOperationExpr && (scopeExpr as SetOperationExpr).getArgKey('by_name') && 2 <= scope.unionScopes?.length) {
      const [
        leftScope,
        rightScope,
      ] = scope.unionScopes;
      const leftOut = scopeOutputs.get(leftScope.expression.id) ?? {};
      const rightOut = scopeOutputs.get(rightScope.expression.id) ?? {};

      const rename: Record<string, string> = {};

      for (const [
        origName,
        leftCanon,
      ] of Object.entries(leftOut)) {
        const rightCanon = rightOut[origName];

        if (rightCanon && rightCanon !== leftCanon) {
          rename[rightCanon] = leftCanon;
        }
      }

      if (Object.keys(rename).length) {
        const renameStack: Expression[] = [rightScope.expression];

        while (renameStack.length) {
          const node = renameStack.pop()!;

          if (node instanceof SelectExpr) {
            for (const sel of node.selects) {
              if (sel instanceof AliasExpr) {
                const aid = sel.getArgKey('alias') as IdentifierExpr | undefined;

                if (aid instanceof IdentifierExpr && aid.name in rename) {
                  canon(aid, rename[aid.name]!);
                }
              }
            }
          } else if (node instanceof SetOperationExpr) {
            renameStack.push((node.args.this as Expression).unnest());
            renameStack.push((node.args.expression as Expression).unnest());
          } else {
            continue;
          }

          for (const col of findAllInScope(node, [ColumnExpr])) {
            if (!col.table && col.name in rename) {
              canon(col.args.this as IdentifierExpr, rename[col.name]!);
            }
          }
        }

        scopeOutputs.set(rightScope.expression.id, Object.fromEntries(
          Object.entries(rightOut).map(([
            k,
            v,
          ]) => [
            k,
            rename[v] ?? v,
          ]),
        ));
      }
    }
  }

  return expression;
}
