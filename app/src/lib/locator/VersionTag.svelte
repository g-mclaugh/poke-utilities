<script lang="ts">
  import { VERSION_NAME, type VKey } from './versions';
  /** A colored version badge; `only` adds the "only" suffix used on single-version spawns. */
  let { v, only = false }: { v: VKey; only?: boolean } = $props();
</script>

<span class="vtag {v}">{VERSION_NAME[v]}{only ? ' only' : ''}</span>
