<script lang="ts">
  import { resolve } from '$app/paths';
  import EvoSelf from './Evo.svelte';
  import type { EvoNode } from './+page.server';
  let { node, here, how = '' }: { node: EvoNode; here: number; how?: string } = $props();
</script>

<li>
  {#if how}<span class="how">{how} →</span>{/if}
  {#if node.d === here}<b>{node.name}</b>{:else}<a href={resolve('/pokemon/[slug]', { slug: node.slug })}>{node.name}</a>{/if}
  {#if node.to.length}<ul>{#each node.to as c (c.d)}<EvoSelf node={c} {here} how={c.how || 'evolves'} />{/each}</ul>{/if}
</li>

<style>
  ul { list-style: none; margin: 4px 0 0 14px; padding-left: 10px; border-left: 2px solid var(--line); }
  li { margin: 4px 0; }
  .how { color: var(--mut); font-size: 12px; margin-right: 4px; }
  a { color: var(--acc); text-decoration: none; }
</style>
