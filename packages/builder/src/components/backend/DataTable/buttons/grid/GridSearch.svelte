<script lang="ts">
  import { getContext, tick } from "svelte"
  import type { Writable } from "svelte/store"
  import { Search } from "@budibase/bbui"
  import { Utils } from "@budibase/frontend-core"

  interface GridContext {
    globalSearch: Writable<string>
    ui: { actions: { blur: () => void } }
  }

  const { globalSearch, ui } = getContext<GridContext>("grid")

  // The grid clears the search when changing table
  let value = $derived($globalSearch)
  let inputRef = $state<HTMLInputElement>()

  const updateSearch = Utils.debounce(
    (search: string) => globalSearch.set(search),
    250
  )

  const onChange = (search: string) => {
    value = search
    updateSearch(search)
  }

  const onKeyDown = async (e: KeyboardEvent) => {
    if (e.key === "Escape" && inputRef && e.target === inputRef) {
      onChange("")
      await tick()
      inputRef.blur()
      return
    }

    const isFind =
      (e.ctrlKey || e.metaKey) &&
      !e.shiftKey &&
      !e.altKey &&
      e.key.toLowerCase() === "f"
    // Leave the shortcut alone in modals and in editors with their own search
    if (
      !isFind ||
      e.defaultPrevented ||
      document.querySelector(".spectrum-Modal.is-open")
    ) {
      return
    }
    e.preventDefault()
    ui.actions.blur()
    inputRef?.focus()
    inputRef?.select()
  }
</script>

<svelte:window onkeydown={onKeyDown} />

<div class="search" data-grid-ignore>
  <Search
    bind:inputRef
    {value}
    placeholder="Search"
    on:change={e => onChange(e.detail)}
  />
</div>

<style>
  .search {
    width: 180px;
  }
</style>
