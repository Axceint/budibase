import { fireEvent, render, screen, waitFor } from "@testing-library/svelte"
import { get, writable } from "svelte/store"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import GridSearch from "./GridSearch.svelte"

const setup = () => {
  const globalSearch = writable("")
  const blur = vi.fn()
  render(GridSearch, {
    context: new Map([["grid", { globalSearch, ui: { actions: { blur } } }]]),
  })
  const input = screen.getByPlaceholderText<HTMLInputElement>("Search")
  return { globalSearch, blur, input }
}

describe("GridSearch", () => {
  let grid: ReturnType<typeof setup>

  beforeEach(() => {
    grid = setup()
  })

  afterEach(() => {
    document.body.innerHTML = ""
  })

  it.each([{ ctrlKey: true }, { metaKey: true }])(
    "focuses the search instead of the browser find for %j",
    async modifier => {
      const notPrevented = await fireEvent.keyDown(document.body, {
        key: "f",
        ...modifier,
      })

      expect(notPrevented).toBe(false)
      expect(document.activeElement).toBe(grid.input)
      expect(grid.blur).toHaveBeenCalled()
    }
  )

  it("leaves the shortcut alone when a modal is open", async () => {
    const modal = document.createElement("div")
    modal.className = "spectrum-Modal is-open"
    document.body.appendChild(modal)

    const notPrevented = await fireEvent.keyDown(document.body, {
      key: "f",
      ctrlKey: true,
    })

    expect(notPrevented).toBe(true)
    expect(document.activeElement).not.toBe(grid.input)
  })

  it("updates the grid search when typing", async () => {
    await fireEvent.input(grid.input, { target: { value: "foo" } })

    await waitFor(() => expect(get(grid.globalSearch)).toBe("foo"))
  })

  it("clears the search and leaves the input on escape", async () => {
    grid.globalSearch.set("foo")
    await waitFor(() => expect(grid.input.value).toBe("foo"))
    grid.input.focus()

    await fireEvent.keyDown(grid.input, { key: "Escape" })

    await waitFor(() => expect(get(grid.globalSearch)).toBe(""))
    expect(grid.input.value).toBe("")
    expect(document.activeElement).not.toBe(grid.input)
  })

  it("clears the input when the grid resets the search", async () => {
    grid.globalSearch.set("foo")
    await waitFor(() => expect(grid.input.value).toBe("foo"))

    grid.globalSearch.set("")

    await waitFor(() => expect(grid.input.value).toBe(""))
  })
})
