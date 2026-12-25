import {
  CalculationType,
  FieldConstraints,
  FieldSchema,
  FieldType,
  FormulaType,
  UICondition,
  UIRow,
} from "@budibase/types"

export type UIColumn = FieldSchema & {
  label: string
  readonly: boolean
  conditions?: UICondition[]
  format?: (row: UIRow) => any
  related?: {
    field: string
    subField: string
  }
  primaryDisplay?: boolean
  schema: {
    disabled: boolean
    type: FieldType
    readonly: boolean
    autocolumn: boolean
    cellRenderType?: FieldType | "role"
    constraints?: FieldConstraints
    externalType?: string
    formulaType?: FormulaType
  }
  calculationType: CalculationType
  __idx: number
  __left: number
  width: number
}
