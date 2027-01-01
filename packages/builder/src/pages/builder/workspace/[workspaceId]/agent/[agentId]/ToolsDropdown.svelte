<script lang="ts">
  import { tick } from "svelte"
  import { Body, Button, ActionMenu, MenuItem, Icon } from "@budibase/bbui"
  import { ToolType } from "@budibase/types"
  import type { AgentTool } from "./toolTypes"
  import ToolIcon from "./ToolIcon.svelte"

  export interface Props {
    filteredTools: AgentTool[]
    toolSections: Record<string, AgentTool[]>
    toolSearch: string
    webSearchEnabled: boolean
    allowMultiple?: boolean
    onAddTools: (toolNames: string[]) => void
    onAddApiConnection: () => void
    onConfigureWebSearch: () => void
    onClose?: () => void
  }

  let {
    filteredTools,
    toolSections,
    toolSearch = $bindable(""),
    webSearchEnabled = false,
    allowMultiple = true,
    onAddTools,
    onAddApiConnection,
    onConfigureWebSearch,
    onClose,
  }: Props = $props()

  let toolsMenu: ActionMenu | undefined
  let toolsMenuElement: HTMLDivElement | undefined
  let searchInput: HTMLInputElement | undefined
  let multiple = $state(true)
  let selectedToolNames = $state<string[]>([])

  let addLabel = $derived.by(() => {
    const count = selectedToolNames.length
    if (!count) {
      return "Add tools"
    }
    return `Add ${count} ${count === 1 ? "tool" : "tools"}`
  })

  const handleOpen = async () => {
    // Fixed while open so the menu doesn't change layout as it closes
    multiple = allowMultiple
    selectedToolNames = []
    await tick()
    searchInput?.focus()
  }

  const openWebSearchConfig = () => {
    toolsMenu?.hide()
    onConfigureWebSearch()
  }

  const handleWebSearchConfigClick = (event: MouseEvent) => {
    event.stopPropagation()
    openWebSearchConfig()
  }

  const addTools = (toolNames: string[]) => {
    onAddTools(toolNames)
    toolsMenu?.hide()
  }

  const needsSetup = (tool: AgentTool) =>
    tool.sourceType === ToolType.SEARCH && !webSearchEnabled

  const getCheckboxIcon = (selected: boolean) => {
    if (!multiple) {
      return undefined
    }
    return selected ? "check-square" : "square"
  }

  const selectTool = (tool: AgentTool) => {
    const toolName = tool.runtimeBinding
    if (needsSetup(tool)) {
      openWebSearchConfig()
    } else if (!multiple) {
      addTools([toolName])
    } else if (selectedToolNames.includes(toolName)) {
      selectedToolNames = selectedToolNames.filter(name => name !== toolName)
    } else {
      selectedToolNames = [...selectedToolNames, toolName]
    }
  }

  const handleKeydown = (event: KeyboardEvent) => {
    const items = Array.from(
      toolsMenuElement?.querySelectorAll<HTMLElement>(
        '[role^="menuitem"]:not(.is-disabled), button:not(:disabled)'
      ) || []
    )
    const focusableElements = searchInput ? [searchInput, ...items] : items
    const activeElement = document.activeElement as HTMLElement
    const activeIndex = focusableElements.indexOf(activeElement)
    const activeItemIndex = items.indexOf(activeElement)

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!focusableElements.length) {
        return
      }
      event.preventDefault()
      const direction = event.key === "ArrowDown" ? 1 : -1
      let nextIndex
      if (activeIndex === -1) {
        nextIndex = direction === 1 ? 0 : focusableElements.length - 1
      } else {
        nextIndex =
          (activeIndex + direction + focusableElements.length) %
          focusableElements.length
      }
      focusableElements[nextIndex].focus()
    } else if (
      (event.key === "Enter" || event.key === " ") &&
      activeItemIndex >= 0
    ) {
      event.preventDefault()
      items[activeItemIndex].click()
    } else if (event.key === "Escape") {
      event.preventDefault()
      toolsMenu?.hide()
    }
  }

  export const show = () => toolsMenu?.show()
</script>

<ActionMenu
  bind:this={toolsMenu}
  on:open={handleOpen}
  on:close={() => onClose?.()}
  align="right"
  roundedPopover
  portalTarget=".tools-popover-container"
>
  <div slot="control">
    <Button secondary size="S" icon="plus-circle">Add tools</Button>
  </div>

  <div
    class="tools-menu"
    role="presentation"
    bind:this={toolsMenuElement}
    onkeydown={handleKeydown}
  >
    <div class="tools-menu-header">
      <input
        bind:this={searchInput}
        class="tools-filter"
        type="text"
        placeholder="Search"
        bind:value={toolSearch}
        aria-label="Filter tools"
      />
    </div>

    <div class="tools-menu-content">
      {#if filteredTools.length === 0}
        <div class="tool-empty">
          <Body size="S" color="var(--spectrum-global-color-gray-600)">
            No tools available
          </Body>
        </div>
      {/if}
      {#if filteredTools.length > 0}
        {#each Object.keys(toolSections) as section}
          <div class="tool-section">
            <div class="tool-section-header">
              <span class="section-title">{section}</span>
              {#if section === "API tools"}
                <Button
                  secondary
                  size="S"
                  icon="plus"
                  on:click={() => {
                    toolsMenu?.hide()
                    onAddApiConnection()
                  }}>Add API connection</Button
                >
              {/if}
            </div>
            {#each toolSections[section] as tool}
              {@const selectable = multiple && !needsSetup(tool)}
              {@const selected = selectedToolNames.includes(
                tool.runtimeBinding
              )}
              <MenuItem
                noClose
                icon={getCheckboxIcon(selected)}
                iconWeight={selected ? "fill" : "regular"}
                iconColour={selected
                  ? "var(--spectrum-global-color-blue-500)"
                  : undefined}
                iconHidden={!selectable}
                checked={selectable ? selected : undefined}
                on:click={() => selectTool(tool)}
              >
                <div class="tool-item">
                  <div class="tool-item-icon">
                    <ToolIcon
                      icon={tool.icon}
                      size="S"
                      fallbackIcon={tool.fallbackIcon || "Wrench"}
                    />
                  </div>
                  <span class="tool-item-label">
                    {#if tool.sourceType === ToolType.SEARCH}
                      Web search
                    {:else}
                      {#if tool.sourceLabel}{tool.sourceLabel}:
                      {/if}{tool.readableName || tool.name}
                    {/if}
                  </span>
                  {#if tool.sourceType === ToolType.SEARCH}
                    <div class="web-search-actions">
                      {#if webSearchEnabled && !multiple}
                        <Icon
                          name="check"
                          size="S"
                          color="var(--spectrum-semantic-positive-color-default)"
                        />
                      {/if}
                      <Icon
                        size="S"
                        name="gear"
                        hoverable={true}
                        on:click={handleWebSearchConfigClick}
                      />
                    </div>
                  {/if}
                </div>
              </MenuItem>
            {/each}
          </div>
        {/each}
      {/if}
    </div>

    {#if multiple}
      <div class="tools-menu-footer">
        <Button
          cta
          size="S"
          disabled={!selectedToolNames.length}
          on:click={() => addTools(selectedToolNames)}
        >
          {addLabel}
        </Button>
      </div>
    {/if}
  </div>
</ActionMenu>

<style>
  :global([slot="control"] .spectrum-Button.new-styles .spectrum-Button-label) {
    font-weight: 500;
  }

  .tools-menu-header {
    display: flex;
    padding: var(--spectrum-listitem-padding-y)
      var(--spectrum-listitem-padding-right) var(--spectrum-listitem-padding-y)
      var(--spectrum-listitem-padding-left);
  }

  .tools-filter {
    flex: 1;
    border: none;
    outline: none;
    background: transparent;
    color: var(--spectrum-global-color-gray-900);
    font-size: var(--font-size-s);
  }

  .tools-menu-content {
    max-height: clamp(200px, calc(100vh - 340px), 600px);
    width: 420px;
    overflow-y: auto;
  }

  .tools-menu-footer {
    display: flex;
    justify-content: flex-end;
    padding: var(--spacing-m) var(--spectrum-listitem-padding-right)
      var(--spacing-s) var(--spectrum-listitem-padding-left);
    border-top: 1px solid var(--spectrum-global-color-gray-200);
  }

  .tool-section {
    display: flex;
    flex-direction: column;
  }

  .tool-section-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--spacing-s) var(--spectrum-listitem-padding-left);
    color: var(--spectrum-global-color-gray-600);
  }

  .section-title {
    font-size: var(--font-size-s);
    font-weight: 500;
  }

  .tool-empty {
    padding: var(--spacing-l);
    text-align: center;
  }

  .tool-item {
    display: flex;
    align-items: center;
    gap: var(--spacing-m);
  }

  .web-search-actions {
    margin-left: auto;
    display: flex;
    align-items: center;
    gap: var(--spacing-s);
  }

  .tool-item-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 16px;
    height: 16px;
  }

  .tool-item-label {
    font-size: var(--font-size-s);
  }
</style>
