<script lang="ts">
  import RegionWild from './RegionWild.svelte';
  import { SINNOH } from '#lib/regional/sinnoh';
</script>

<RegionWild game="dppt" file="data/dppt_wild.json" spec={SINNOH} absent={["ramanaspark"]} start="route201" title="Diamond / Pearl / Platinum" tag="wild Pokémon across Sinnoh"
  mapNote="Ramanas Park is grayed out: it only exists in Brilliant Diamond / Shining Pearl."
  blurb="Search a Pokémon to light up the routes and places where it appears, or pick one on the map or in the list to see everything there, most common first. Pick your game to hide the other versions' exclusives.">
  {#snippet more()}
    <section class="card">
      <h3>Good to know</h3>
      <ul class="info">
        <li>Rates are the encounter slot rates from the game data. Routes that change with the time of day list morning, day and night separately.</li>
        <li>Swarms, the Poké Radar, Honey Trees, the Great Marsh's daily Pokémon and a Game Boy Advance game in slot 2 list only the Pokémon they add, at that slot's rate.</li>
        <li>Roaming Pokémon (Mesprit, Cresselia and others) are listed under "Roaming Sinnoh" in the list.</li>
      </ul>
    </section>
  {/snippet}
</RegionWild>

<style>
  .info { margin: 0; padding-left: 18px; font-size: 13px; display: grid; gap: 6px; }
</style>
