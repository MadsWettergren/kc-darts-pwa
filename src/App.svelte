<script lang="ts">
  import X01Game from "./screens/X01Game.svelte";
  import type { GameSetup } from "./engines/x01";

  // Hard-coded for now. Player select will provide this later.
  const setup: GameSetup = {
    startScore: 501,
    firstTo: 2,
    players: [
      { id: "a", name: "Anna" },
      { id: "b", name: "Ben" },
    ],
  };
</script>

<X01Game {setup} />
