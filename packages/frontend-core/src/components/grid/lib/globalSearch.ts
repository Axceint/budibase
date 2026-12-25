import { SqlNumberTypeRangeMap } from "@budibase/shared-core"
import {
  ArrayOperator,
  BasicOperator,
  FieldType,
  FormulaType,
  SearchFilter,
  UIColumn,
} from "@budibase/types"

// Some SQL databases reject the whole query if a number doesn't fit the column
const fitsNumberColumn = (value: number, externalType?: string) => {
  const range =
    SqlNumberTypeRangeMap[externalType as keyof typeof SqlNumberTypeRangeMap]
  return (
    !range ||
    (Number.isInteger(value) && value >= range.min && value <= range.max)
  )
}

const isBigInt = (value: string) =>
  /^-?\d+$/.test(value) && BigInt.asIntN(64, BigInt(value)) === BigInt(value)

const getColumnFilter = ({
  column,
  value,
  isExternal,
}: {
  column: UIColumn
  value: string
  isExternal: boolean
}): SearchFilter | undefined => {
  const { type, constraints, externalType, formulaType } = column.schema
  const field = column.name

  switch (type) {
    case FieldType.STRING:
    case FieldType.LONGFORM:
    case FieldType.BARCODEQR:
    case FieldType.OPTIONS:
      return { field, type, operator: BasicOperator.FUZZY, value }

    // External tables compute these after querying, so they can't be searched
    case FieldType.FORMULA:
    case FieldType.AI:
      if (
        isExternal ||
        (type === FieldType.FORMULA && formulaType !== FormulaType.STATIC)
      ) {
        return
      }
      return { field, type, operator: BasicOperator.FUZZY, value }

    case FieldType.NUMBER: {
      const number = Number(value)
      if (!Number.isFinite(number) || !fitsNumberColumn(number, externalType)) {
        return
      }
      return { field, type, operator: BasicOperator.EQUAL, value: number }
    }

    case FieldType.BIGINT:
      if (!isBigInt(value)) {
        return
      }
      return { field, type, operator: BasicOperator.EQUAL, value }

    case FieldType.ARRAY: {
      const options = constraints?.inclusion?.filter(option =>
        option.toLowerCase().includes(value.toLowerCase())
      )
      if (!options?.length) {
        return
      }
      return {
        field,
        type,
        operator: ArrayOperator.CONTAINS_ANY,
        value: options,
      }
    }
  }
}

// Builds one filter per column that is able to match the search value
export const getGlobalSearchFilters = ({
  columns,
  value,
  isExternal,
}: {
  columns: UIColumn[]
  value: string
  isExternal: boolean
}): SearchFilter[] =>
  columns
    .filter(col => col.visible && !col.related && !col.calculationType)
    .map(column => getColumnFilter({ column, value, isExternal }))
    .filter(filter => filter !== undefined)
