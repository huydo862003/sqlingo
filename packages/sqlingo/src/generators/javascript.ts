import {
  Dialect,
} from '../dialects/dialect';
import type {
  Expression,
} from '../expressions';
import {
  AddExpr,
  AliasExpr,
  AnonymousExpr,
  AndExpr,
  ArrayExpr,
  BetweenExpr,
  BooleanExpr,
  CaseExpr,
  CastExpr,
  ColumnExpr,
  ConcatExpr,
  DistinctExpr,
  DivExpr,
  DotExpr,
  EqExpr,
  ExtractExpr,
  FuncExpr,
  InExpr,
  IntervalExpr,
  IsExpr,
  JsonExtractExpr,
  JsonPathExpr,
  JsonPathKeyExpr,
  JsonPathSubscriptExpr,
  LambdaExpr,
  LiteralExpr,
  ModExpr,
  MulExpr,
  NeqExpr,
  NotExpr,
  NullExpr,
  OrderedExpr,
  OrExpr,
  StarExpr,
  SubExpr,
} from '../expressions';
import {
  ALL_FUNCTIONS,
} from '../parser/function_registry';
import {
  Generator,
} from '../generator';

function orderedJs (this: Generator, expression: OrderedExpr): string {
  const thisSql = this.sql(expression, 'this');
  const desc = expression.args.desc ? 'true' : 'false';
  const nullsFirst = expression.args.nullsFirst ? 'true' : 'false';

  return `ORDERED(${thisSql}, { desc: ${desc}, undefinedFirst: ${nullsFirst} })`;
}

function rename (this: Generator, e: Expression): string {
  try {
    const values = Object.values(e.args);

    if (values.length === 1) {
      const val = values[0];

      if (!Array.isArray(val)) {
        return this.func(e._constructor.key, [val]);
      }

      return this.func(e._constructor.key, val);
    }

    if (e instanceof FuncExpr && (e._constructor as typeof FuncExpr).isVarLenArgs) {
      const args = [];

      for (const v of values) {
        if (Array.isArray(v)) {
          args.push(...v);
        } else if (v !== undefined) {
          args.push(v);
        }
      }

      return this.func(e._constructor.key, args);
    }

    return this.func(
      e._constructor.key,
      values.filter((v) => v !== undefined),
    );
  } catch (ex) {
    throw new Error(`Could not rename ${e}: ${ex}`);
  }
}

function caseJs (this: Generator, expression: CaseExpr): string {
  const thisStr = this.sql(expression, 'this');
  let chain = this.sql(expression, 'default') || 'null';

  const ifs = expression.args.ifs ?? [];

  for (const e of [...ifs].reverse()) {
    const trueStr = this.sql(e, 'true');
    let condition = this.sql(e, 'this');

    if (thisStr) {
      condition = `${thisStr} === (${condition})`;
    }
    chain = `(${condition} ? ${trueStr} : (${chain}))`;
  }

  return chain;
}

function lambdaJs (this: Generator, e: LambdaExpr): string {
  return `(${this.expressions(e, {
    flat: true,
  })}) => ${this.sql(e, 'this')}`;
}

function divJs (this: Generator, e: DivExpr): string {
  let denominator = this.sql(e, 'expression');

  if (e.args.safe) {
    denominator += ' || undefined';
  }

  let sql = `DIV(${this.sql(e, 'this')}, ${denominator})`;

  if (e.args.typed) {
    sql = `Math.trunc(${sql})`;
  }

  return sql;
}

export class JavascriptGenerator extends Generator {
  static override get TRANSFORMS () {
    const parent = super.TRANSFORMS;

    const overrides = new Map<typeof Expression, (this: Generator, e: any) => string>([
      ...parent.entries(),
      [
        AddExpr,
        function (this: Generator, e: AddExpr) {
          return `ADD(${this.sql(e, 'this')}, ${this.sql(e, 'expression')})`;
        },
      ],
      [
        AnonymousExpr,
        function (this: Generator, e: AnonymousExpr) {
          return this.func(e.name, e.args.expressions ?? []);
        },
      ],
      [
        AliasExpr,
        function (this: Generator, e: AliasExpr) {
          return this.sql(e.args.this as Expression);
        },
      ],
      [
        AndExpr,
        function (this: Generator, e: AndExpr) {
          return this.binary(e, '&&');
        },
      ],
      [
        ArrayExpr,
        function (this: Generator, e: ArrayExpr) {
          return `[${this.expressions(e, {
            flat: true,
          })}]`;
        },
      ],
      [
        BetweenExpr,
        rename,
      ],
      [
        BooleanExpr,
        function (this: Generator, e: BooleanExpr) {
          return e.args.this ? 'true' : 'false';
        },
      ],
      [
        CaseExpr,
        caseJs,
      ],
      [
        CastExpr,
        function (this: Generator, e: CastExpr) {
          const toExpr = e.args.to;
          const toKind = typeof toExpr === 'string'
            ? toExpr.toLowerCase()
            : this.sql(toExpr as Expression).toLowerCase();

          return `CAST(${this.sql(e.args.this as Expression)}, '${toKind}')`;
        },
      ],
      [
        ColumnExpr,
        function (this: Generator, e: ColumnExpr) {
          const table = this.sql(e, 'table') || undefined;
          const col = this.sql(e.args.this as Expression);

          return `scope[${table}][${col}]`;
        },
      ],
      [
        ConcatExpr,
        function (this: Generator, e: ConcatExpr) {
          return this.func(
            e.args.safe ? 'SAFECONCAT' : 'CONCAT',
            e.args.expressions ?? [],
          );
        },
      ],
      [
        DistinctExpr,
        function (this: Generator, e: DistinctExpr) {
          return `new Set([${this.sql(e, 'this')}])`;
        },
      ],
      [
        DotExpr,
        function (this: Generator, e: DotExpr) {
          const left = this.sql(e.args.this as Expression);
          const right = this.sql(e.args.expression as Expression);

          return `${left}[${right}]`;
        },
      ],
      [
        DivExpr,
        divJs,
      ],
      [
        EqExpr,
        function (this: Generator, e: EqExpr) {
          return `EQ(${this.sql(e, 'this')}, ${this.sql(e, 'expression')})`;
        },
      ],
      [
        NeqExpr,
        function (this: Generator, e: NeqExpr) {
          return `NEQ(${this.sql(e, 'this')}, ${this.sql(e, 'expression')})`;
        },
      ],
      [
        ModExpr,
        function (this: Generator, e: ModExpr) {
          return `MOD(${this.sql(e, 'this')}, ${this.sql(e, 'expression')})`;
        },
      ],
      [
        MulExpr,
        function (this: Generator, e: MulExpr) {
          return `MUL(${this.sql(e, 'this')}, ${this.sql(e, 'expression')})`;
        },
      ],
      [
        SubExpr,
        function (this: Generator, e: SubExpr) {
          return `SUB(${this.sql(e, 'this')}, ${this.sql(e, 'expression')})`;
        },
      ],
      [
        ExtractExpr,
        function (this: Generator, e: ExtractExpr) {
          return `EXTRACT('${e.name.toLowerCase()}', ${this.sql(e, 'expression')})`;
        },
      ],
      [
        InExpr,
        function (this: Generator, e: InExpr) {
          return `[${this.expressions(e, {
            flat: true,
          })}].includes(${this.sql(e, 'this')})`;
        },
      ],
      [
        IntervalExpr,
        function (this: Generator, e: IntervalExpr) {
          return `INTERVAL(${this.sql(e.args.this as Expression)}, '${this.sql(e.args.unit as Expression)}')`;
        },
      ],
      [
        IsExpr,
        function (this: Generator, e: IsExpr) {
          return e.args.this instanceof LiteralExpr ? this.binary(e, '===') : this.binary(e, '===');
        },
      ],
      [
        JsonExtractExpr,
        function (this: Generator, e: JsonExtractExpr) {
          return this.func(
            JsonExtractExpr.key,
            [
              e.args.this as Expression,
              e.args.expression as Expression,
              ...(e.args.expressions ?? []) as Expression[],
            ],
          );
        },
      ],
      [
        JsonPathExpr,
        function (this: Generator, e: JsonPathExpr) {
          const parts = e.args.expressions ?? [];

          return `[${parts.slice(1).map((p) => this.sql(p as Expression))
            .join(',')}]`;
        },
      ],
      [
        JsonPathKeyExpr,
        function (this: Generator, e: JsonPathKeyExpr) {
          return `'${this.sql(e.args.this as Expression)}'`;
        },
      ],
      [
        JsonPathSubscriptExpr,
        function (this: Generator, e: JsonPathSubscriptExpr) {
          return `'${e.args.this}'`;
        },
      ],
      [
        LambdaExpr,
        lambdaJs,
      ],
      [
        NotExpr,
        function (this: Generator, e: NotExpr) {
          return `!(${this.sql(e.args.this as Expression)})`;
        },
      ],
      [
        NullExpr,
        () => 'undefined',
      ],
      [
        OrExpr,
        function (this: Generator, e: OrExpr) {
          return this.binary(e, '||');
        },
      ],
      [
        OrderedExpr,
        orderedJs,
      ],
      [
        StarExpr,
        () => '1',
      ],
    ]);

    for (const cls of ALL_FUNCTIONS) {
      if (!overrides.has(cls as typeof Expression)) {
        overrides.set(cls as typeof Expression, rename);
      }
    }

    return overrides;
  }
}

export class JavascriptDialect extends Dialect {
  static Generator = JavascriptGenerator;
}
