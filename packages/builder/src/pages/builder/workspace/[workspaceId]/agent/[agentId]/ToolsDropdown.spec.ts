import { fireEvent, render, screen } from "@testing-library/svelte"
import { ToolType } from "@budibase/types"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { AgentTool } from "./toolTypes"
import ToolsDropdown from "./ToolsDropdown.svelte"

const createTool = ({
  name,
  sourceType = ToolType.INTERNAL_TABLE,
}: {
  name: string
  sourceType?: ToolType
}): AgentTool => ({
  name,
  sourceType,
  description: name,
  readableName: name,
  readableBinding: `budibase.${name}`,
  runtimeBinding: `runtime_${name}`,
  executionPolicy: { mode: "admin" },
})

const listRows = createTool({ name: "list_rows" })
const createRow = createTool({ name: "create_row" })
const webSearch = createTool({
  name: "web_search",
  sourceType: ToolType.SEARCH,
})

describe("ToolsDropdown", () => {
  const onAddTools = vi.fn()
  const onConfigureWebSearch = vi.fn()

  const toolProps = (tools: AgentTool[]) => ({
    filteredTools: tools,
    toolSections: { Tools: tools },
  })

  const openMenu = async (props: { allowMultiple?: boolean } = {}) => {
    const result = render(ToolsDropdown, {
      ...toolProps([listRows, createRow, webSearch]),
      toolSearch: "",
      webSearchEnabled: false,
      onAddTools,
      onAddApiConnection: vi.fn(),
      onConfigureWebSearch,
      ...props,
    })
    await fireEvent.click(screen.getByRole("button", { name: /Add tools/ }))
    return result
  }

  const getTool = (name: string) =>
    screen.getByRole("menuitemcheckbox", { name: new RegExp(name) })

  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        disconnect() {}
      }
    )
    const container = document.createElement("div")
    container.className = "tools-popover-container"
    document.body.appendChild(container)
  })

  afterEach(() => {
    document.body.innerHTML = ""
    vi.unstubAllGlobals()
  })

  it("adds every ticked tool at once", async () => {
    await openMenu()

    await fireEvent.click(getTool("list_rows"))
    await fireEvent.click(getTool("create_row"))
    await fireEvent.click(screen.getByRole("button", { name: "Add 2 tools" }))

    expect(onAddTools).toHaveBeenCalledTimes(1)
    expect(onAddTools).toHaveBeenCalledWith([
      "runtime_list_rows",
      "runtime_create_row",
    ])
  })

  it("leaves out tools that were unticked", async () => {
    await openMenu()

    await fireEvent.click(getTool("list_rows"))
    await fireEvent.click(getTool("create_row"))
    await fireEvent.click(getTool("list_rows"))
    await fireEvent.click(screen.getByRole("button", { name: "Add 1 tool" }))

    expect(onAddTools).toHaveBeenCalledWith(["runtime_create_row"])
  })

  it("keeps ticked tools when the search hides them", async () => {
    const { rerender } = await openMenu()

    await fireEvent.click(getTool("list_rows"))
    await rerender(toolProps([createRow]))
    await fireEvent.click(getTool("create_row"))
    await fireEvent.click(screen.getByRole("button", { name: "Add 2 tools" }))

    expect(onAddTools).toHaveBeenCalledWith([
      "runtime_list_rows",
      "runtime_create_row",
    ])
  })

  it("toggles the focused tool with the keyboard", async () => {
    await openMenu()

    await fireEvent.keyDown(screen.getByLabelText("Filter tools"), {
      key: "ArrowDown",
    })
    await fireEvent.keyDown(document.activeElement!, { key: "Enter" })

    expect(getTool("list_rows").getAttribute("aria-checked")).toBe("true")
  })

  it("adds a tool straight away when only one can be picked", async () => {
    await openMenu({ allowMultiple: false })

    await fireEvent.click(screen.getByRole("menuitem", { name: /list_rows/ }))

    expect(onAddTools).toHaveBeenCalledWith(["runtime_list_rows"])
  })

  it("opens web search setup instead of ticking it when it isn't configured", async () => {
    await openMenu()

    await fireEvent.click(screen.getByRole("menuitem", { name: /Web search/ }))

    expect(onConfigureWebSearch).toHaveBeenCalledTimes(1)
    expect(onAddTools).not.toHaveBeenCalled()
  })
})
