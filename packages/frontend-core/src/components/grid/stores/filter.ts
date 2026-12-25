import { get, derived, Writable, Readable } from "svelte/store"
import {
  ArrayOperator,
  BasicOperator,
  EmptyFilterOption,
  FieldType,
  SearchFilterGroup,
  UIColumn,
  UILegacyFilter,
  UILogicalOperator,
  UISearchFilter,
} from "@budibase/types"
import { isExternalTableId } from "@budibase/shared-core"
import { Store as StoreContext } from "."
import { derivedMemo, memo } from "../../../utils/memo"
import { getGlobalSearchFilters } from "../lib/globalSearch"

export interface FilterStore {
  filter: Writable<UISearchFilter | undefined>
  inlineFilters: Writable<UILegacyFilter[]>
  globalSearch: Writable<string>
}

export interface FilterDerivedStore {
  transientFilters: Readable<UISearchFilter | undefined>
  allFilters: Readable<UISearchFilter | undefined>
}

export type Store = FilterStore & FilterDerivedStore

export const createStores = (context: StoreContext): FilterStore => {
  const { props } = context

  // Initialise to default props
  const filter = memo(get(props).initialFilter ?? undefined)
  const inlineFilters = memo([])
  const globalSearch = memo("")

  return {
    filter,
    inlineFilters,
    globalSearch,
  }
}

export const deriveStores = (context: StoreContext): FilterDerivedStore => {
  const { filter, inlineFilters, globalSearch, columns, props } = context

  // Inline filters and global search, which are never saved to a view
  const transientFilters = derivedMemo(
    derived(
      [inlineFilters, globalSearch, columns, props],
      ([$inlineFilters, $globalSearch, $columns, $props]):
        | UISearchFilter
        | undefined => {
        const groups: SearchFilterGroup[] = []
        if ($inlineFilters?.length) {
          groups.push({
            logicalOperator: UILogicalOperator.ALL,
            filters: $inlineFilters,
          })
        }
        const value = $globalSearch.trim()
        if (value) {
          const filters = getGlobalSearchFilters({
            columns: $columns,
            value,
            isExternal: isExternalTableId($props.datasource?.tableId ?? ""),
          })
          // Show no rows if none of the columns are able to match the value
          if (!filters.length) {
            return { onEmptyFilter: EmptyFilterOption.RETURN_NONE, groups: [] }
          }
          groups.push({ logicalOperator: UILogicalOperator.ANY, filters })
        }
        return groups.length
          ? { logicalOperator: UILogicalOperator.ALL, groups }
          : undefined
      }
    ),
    filters => filters
  )

  const allFilters = derived(
    [filter, transientFilters],
    ([$filter, $transientFilters]) => {
      // Just use filter prop if no transient filters
      if (!$transientFilters) {
        return $filter
      }
      // Just use transient filters if no filter, or if nothing can match
      if (!$filter?.groups?.length || !$transientFilters.groups?.length) {
        return $transientFilters
      }
      // Join them together if both
      return {
        ...$transientFilters,
        groups: [...$transientFilters.groups, ...$filter.groups],
      }
    }
  )

  return {
    transientFilters,
    allFilters,
  }
}

export const createActions = (context: StoreContext) => {
  const { filter, inlineFilters } = context

  const addInlineFilter = (column: UIColumn, value: string) => {
    const filterId = `inline-${column.name}`
    const type = column.schema.type
    const inlineFilter: UILegacyFilter = {
      field: column.name,
      id: filterId,
      operator: BasicOperator.STRING,
      valueType: "value",
      type,
      value,
    }

    // Add overrides specific so the certain column type
    if (type === FieldType.NUMBER) {
      inlineFilter.value = parseFloat(value)
      inlineFilter.operator = BasicOperator.EQUAL
    } else if (type === FieldType.BIGINT) {
      inlineFilter.operator = BasicOperator.EQUAL
    } else if (type === FieldType.ARRAY) {
      inlineFilter.operator = ArrayOperator.CONTAINS
    }

    inlineFilters.update($inlineFilters => {
      // Remove any existing inline filter for this column
      $inlineFilters = $inlineFilters?.filter(x => x.id !== filterId)

      // Add new one if a value exists
      if (value) {
        $inlineFilters.push(inlineFilter)
      }
      return $inlineFilters
    })
  }

  return {
    filter: {
      ...filter,
      actions: {
        addInlineFilter,
      },
    },
  }
}

export const initialise = (context: StoreContext) => {
  const { filter, initialFilter, datasource, globalSearch } = context

  // Reset filter when initial filter prop changes
  initialFilter.subscribe($initialFilter =>
    filter.set($initialFilter ?? undefined)
  )

  // Reset search when changing datasource
  datasource.subscribe(() => globalSearch.set(""))
}
