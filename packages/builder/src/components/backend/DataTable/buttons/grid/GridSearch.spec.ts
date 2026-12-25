import { fireEvent, render, screen, waitFor } from "@testing-library/svelte"
import { get, writable } from "svelte/store"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import GridSearch from "./GridSearch.svelte"

const setup = () => {
  const globalSearch = writable("")
  const datasource = writable({ tableId: "ta_1" })
  // The grid clears the search when changing table
  datasource.subscribe(() => globalSearch.set(""))
  const blur = vi.fn()
  render(GridSearch, {
    context: new Map([
      ["grid", { globalSearch, datasource, ui: { actions: { blur } } }],
    ]),
  })
  return { globalSearch, datasource, blur }
}

const pressFind = (modifier: object = { ctrlKey: true }) =>
  fireEvent.keyDown(document.body, { key: "f", ...modifier })

const queryInput = () =>
  screen.queryByPlaceholderText<HTMLInputElement>("Search all columns")

const openSearch = async () => {
  await pressFind()
  const input = queryInput()!
  await waitFor(() => expect(document.activeElement).toBe(input))
  return input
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
    "opens instead of the browser find for %j",
    async modifier => {
      expect(queryInput()).toBeNull()

      expect(await pressFind(modifier)).toBe(false)

      await waitFor(() => expect(document.activeElement).toBe(queryInput()))
      expect(grid.blur).toHaveBeenCalled()
    }
  )

  it("leaves the shortcut alone when a modal is open", async () => {
    const modal = document.createElement("div")
    modal.className = "spectrum-Modal is-open"
    document.body.appendChild(modal)

    expect(await pressFind()).toBe(true)
    expect(queryInput()).toBeNull()
  })

  it("updates the grid search when typing", async () => {
    const input = await openSearch()

    await fireEvent.input(input, { target: { value: "foo" } })

    await waitFor(() => expect(get(grid.globalSearch)).toBe("foo"))
  })

  it("stays open with an active search when it loses focus", async () => {
    const input = await openSearch()
    await fireEvent.input(input, { target: { value: "foo" } })

    await fireEvent.blur(input)

    expect(queryInput()).toBe(input)
  })

  it("closes when it loses focus without a search", async () => {
    await fireEvent.blur(await openSearch())

    expect(queryInput()).toBeNull()
  })

  it("clears the search and closes on escape", async () => {
    const input = await openSearch()
    await fireEvent.input(input, { target: { value: "foo" } })
    await waitFor(() => expect(get(grid.globalSearch)).toBe("foo"))

    await fireEvent.keyDown(input, { key: "Escape" })

    await waitFor(() => expect(queryInput()).toBeNull())
    await waitFor(() => expect(get(grid.globalSearch)).toBe(""))
  })

  it.each([
    { scenario: "an active search", wait: 300 },
    { scenario: "a search still being typed", wait: 0 },
  ])("does not carry $scenario over to another table", async ({ wait }) => {
    const input = await openSearch()
    await fireEvent.input(input, { target: { value: "foo" } })
    await new Promise(resolve => setTimeout(resolve, wait))

    // Clicking on another table blurs the input first
    await fireEvent.blur(input)
    grid.datasource.set({ tableId: "ta_2" })
    await new Promise(resolve => setTimeout(resolve, 300))

    expect(get(grid.globalSearch)).toBe("")
    expect(queryInput()).toBeNull()
  })
})
