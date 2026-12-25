import { get, writable } from "svelte/store"
import { beforeEach, describe, expect, it } from "vitest"
import { dataFilters } from "@budibase/shared-core"
import {
  BasicOperator,
  FieldType,
  UILogicalOperator,
  type UIColumn,
  type UISearchFilter,
} from "@budibase/types"
import type { Store } from "."
import { createStores, deriveStores, initialise } from "./filter"

const rows = [
  { name: "Alice", city: "Paris", age: 30 },
  { name: "Bob", city: "Alicante", age: 40 },
  { name: "Carol", city: "Rome", age: 30 },
]

const columns = [
  { name: "name", visible: true, schema: { type: FieldType.STRING } },
  { name: "city", visible: true, schema: { type: FieldType.STRING } },
  { name: "age", visible: true, schema: { type: FieldType.NUMBER } },
] as UIColumn[]

const romeFilter: UISearchFilter = {
  logicalOperator: UILogicalOperator.ALL,
  groups: [
    {
      logicalOperator: UILogicalOperator.ALL,
      filters: [
        {
          field: "city",
          type: FieldType.STRING,
          operator: BasicOperator.EQUAL,
          value: "Rome",
        },
      ],
    },
  ],
}

const createStore = (cols: UIColumn[]) => {
  const datasource = writable({ type: "table", tableId: "ta_1" })
  let context = {
    datasource,
    columns: writable(cols),
    props: writable({ datasource: get(datasource) }),
    initialFilter: writable(null),
  } as unknown as Store
  context = { ...context, ...createStores(context) }
  context = { ...context, ...deriveStores(context) }
  initialise(context)
  return { ...context, datasource }
}

const findNames = (filter?: UISearchFilter) =>
  dataFilters
    .runQuery(rows, dataFilters.buildQuery(filter))
    .map(row => row.name)

describe("grid global search", () => {
  let store: ReturnType<typeof createStore>

  beforeEach(() => {
    store = createStore(columns)
  })

  it.each([
    ["ali", ["Alice", "Bob"]],
    [" 30 ", ["Alice", "Carol"]],
    ["missing", []],
    ["  ", ["Alice", "Bob", "Carol"]],
  ])("searches every column for %j", (value, expected) => {
    store.globalSearch.set(value)
    expect(findNames(get(store.allFilters))).toEqual(expected)
  })

  it("combines with existing filters without changing them", () => {
    store.filter.set(romeFilter)
    store.globalSearch.set("30")

    expect(findNames(get(store.allFilters))).toEqual(["Carol"])
    expect(findNames(get(store.transientFilters))).toEqual(["Alice", "Carol"])
    expect(get(store.filter)).toEqual(romeFilter)
  })

  it("returns no rows when no column can match the value", () => {
    store = createStore([columns[2]])
    store.filter.set(romeFilter)
    store.globalSearch.set("foo")

    expect(findNames(get(store.allFilters))).toEqual([])
    expect(findNames(get(store.transientFilters))).toEqual([])
  })

  it("resets when the datasource changes", () => {
    store.globalSearch.set("ali")
    store.datasource.set({ type: "table", tableId: "ta_2" })

    expect(get(store.globalSearch)).toEqual("")
    expect(get(store.allFilters)).toBeUndefined()
  })
})
