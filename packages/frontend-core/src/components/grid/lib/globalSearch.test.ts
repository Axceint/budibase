import { describe, expect, it } from "vitest"
import {
  ArrayOperator,
  BasicOperator,
  FieldType,
  FormulaType,
  type FieldConstraints,
  type UIColumn,
} from "@budibase/types"
import { getGlobalSearchFilters } from "./globalSearch"

interface ColumnSchema {
  type: FieldType
  constraints?: FieldConstraints
  externalType?: string
  formulaType?: FormulaType
}

const buildColumn = (schema: ColumnSchema, extra?: object) =>
  ({ name: "col", visible: true, schema, ...extra }) as UIColumn

const search = ({
  column,
  value,
  isExternal = false,
}: {
  column: UIColumn
  value: string
  isExternal?: boolean
}) =>
  getGlobalSearchFilters({ columns: [column], value, isExternal }).map(
    ({ operator, value }) => ({ operator, value })
  )

describe("getGlobalSearchFilters", () => {
  it.each([
    FieldType.STRING,
    FieldType.LONGFORM,
    FieldType.BARCODEQR,
    FieldType.OPTIONS,
  ])("matches part of the value in %s columns", type => {
    expect(search({ column: buildColumn({ type }), value: "foo" })).toEqual([
      { operator: BasicOperator.FUZZY, value: "foo" },
    ])
  })

  it.each([
    FieldType.DATETIME,
    FieldType.BOOLEAN,
    FieldType.LINK,
    FieldType.ATTACHMENTS,
    FieldType.JSON,
    FieldType.BB_REFERENCE_SINGLE,
  ])("ignores %s columns", type => {
    expect(search({ column: buildColumn({ type }), value: "1" })).toEqual([])
  })

  it.each([
    ["hidden", { visible: false }],
    ["related", { related: { field: "name", subField: "rel" } }],
    ["calculated", { calculationType: "sum" }],
  ])("ignores %s columns", (_, extra) => {
    const column = buildColumn({ type: FieldType.STRING }, extra)
    expect(search({ column, value: "foo" })).toEqual([])
  })

  it.each([
    { type: FieldType.NUMBER, value: "1.5", expected: 1.5 },
    { type: FieldType.NUMBER, value: "-3", expected: -3 },
    {
      type: FieldType.BIGINT,
      value: "9223372036854775807",
      expected: "9223372036854775807",
    },
  ])("matches $value exactly in $type columns", ({ type, value, expected }) => {
    expect(search({ column: buildColumn({ type }), value })).toEqual([
      { operator: BasicOperator.EQUAL, value: expected },
    ])
  })

  it.each([
    { type: FieldType.NUMBER, value: "foo" },
    { type: FieldType.NUMBER, value: "1.5", externalType: "integer" },
    { type: FieldType.NUMBER, value: "9876543210", externalType: "integer" },
    { type: FieldType.BIGINT, value: "1.5" },
    { type: FieldType.BIGINT, value: "9223372036854775808" },
  ])(
    "ignores $type columns with external type $externalType for $value",
    ({ type, value, externalType }) => {
      const column = buildColumn({ type, externalType })
      expect(search({ column, value })).toEqual([])
    }
  )

  it("matches part of the options in multi-select columns", () => {
    const column = buildColumn({
      type: FieldType.ARRAY,
      constraints: { inclusion: ["Red", "Dark red", "Blue"] },
    })
    expect(search({ column, value: "red" })).toEqual([
      { operator: ArrayOperator.CONTAINS_ANY, value: ["Red", "Dark red"] },
    ])
    expect(search({ column, value: "green" })).toEqual([])
  })

  it.each([
    { type: FieldType.AI },
    { type: FieldType.FORMULA, formulaType: FormulaType.STATIC },
  ])("only searches $type columns in internal tables", schema => {
    const column = buildColumn(schema)
    expect(search({ column, value: "foo" })).toHaveLength(1)
    expect(search({ column, value: "foo", isExternal: true })).toEqual([])
  })

  it("ignores dynamic formulas", () => {
    const column = buildColumn({
      type: FieldType.FORMULA,
      formulaType: FormulaType.DYNAMIC,
    })
    expect(search({ column, value: "foo" })).toEqual([])
  })
})
