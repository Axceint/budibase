<script lang="ts">
  import { getContext, onDestroy, tick } from "svelte"
  import type { Readable, Writable } from "svelte/store"
  import { Search } from "@budibase/bbui"
  import { Utils } from "@budibase/frontend-core"

  interface GridContext {
    globalSearch: Writable<string>
    datasource: Readable<unknown>
    ui: { actions: { blur: () => void } }
  }

  const { globalSearch, datasource, ui } = getContext<GridContext>("grid")

  let value = $state("")
  let open = $state(false)
  let inputRef = $state<HTMLInputElement>()

  const updateSearch = Utils.debounce(() => globalSearch.set(value), 250)

  const onChange = (search: string) => {
    value = search
    updateSearch()
  }

  const show = async () => {
    ui.actions.blur()
    open = true
    await tick()
    inputRef?.focus()
    inputRef?.select()
  }

  const close = async () => {
    onChange("")
    // Removing the input blurs it, which submits whatever it still contains
    await tick()
    open = false
  }

  const onBlur = () => {
    if (!value) {
      open = false
    }
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape" && inputRef && e.target === inputRef) {
      close()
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
    show()
  }

  // Changing table blurs the input, which would search the new table
  onDestroy(datasource.subscribe(close))
</script>

<svelte:window onkeydown={onKeyDown} />

{#if open}
  <div class="search" data-grid-ignore>
    <Search
      bind:inputRef
      {value}
      placeholder="Search all columns"
      on:change={e => onChange(e.detail)}
      on:clear={close}
      on:blur={onBlur}
    />
  </div>
{/if}

<style>
  .search {
    position: absolute;
    top: calc(var(--controls-height) + 2px);
    right: 8px;
    width: 240px;
    z-index: 20;
    border-radius: 4px;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.4);
  }
</style>
