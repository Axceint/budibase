<script lang="ts">
  import type { AgentTool } from "../../toolTypes"

  export let filteredTools: AgentTool[] = []
  export let onAddTools: (toolNames: string[]) => void

  let open = false

  export const show = () => {
    open = true
  }
</script>

{#if open && filteredTools[0]}
  <button
    type="button"
    on:click={() => onAddTools([filteredTools[0].runtimeBinding])}
  >
    Select tool
  </button>
{/if}

<button
  type="button"
  on:click={() => onAddTools(filteredTools.map(tool => tool.runtimeBinding))}
>
  Add all tools
</button>
