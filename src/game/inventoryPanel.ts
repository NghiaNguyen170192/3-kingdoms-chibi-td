import { HERO_MERGE, heroDef } from "../data.js";
import { gemMergeGroups } from "../gems.js";
import { mergeGroups } from "../items.js";
import { mergeHeroes, mergeItems, mergePlayerGems } from "../player.js";
import type { Rng } from "../rng.js";
import { formatItem } from "../stats.js";
import type { LootDrop, PlayerState } from "../types.js";
import { gemCell, iconHtml, itemCell } from "./itemIcon.js";

/** Run spoils: only the loot this battle dropped. */
export function renderInventory(root: HTMLElement, loot: LootDrop, victory: boolean): void {
  const items = loot.items
    .map(
      (item) =>
        `<li class="loot-row">${iconHtml(itemCell(item.baseId, item.rarity), 28)}<span>${escapeHtml(formatItem(item))}</span></li>`,
    )
    .join("");
  const gems = loot.gems
    .map(
      (gem) =>
        `<li class="loot-row">${iconHtml(gemCell(gem.family, gem.level), 28)}<span>${escapeHtml(gem.name)} Lv.${gem.level}</span></li>`,
    )
    .join("");
  const fragments = Object.entries(loot.fragments)
    .filter(([, count]) => count > 0)
    .map(([heroId, count]) => `<li>${escapeHtml(heroDef(heroId).name)} fragment ×${count}</li>`)
    .join("");
  const battery = loot.energy > 0 ? ` · Energy battery +${loot.energy}` : "";

  root.innerHTML = `
    <p class="muted">${victory ? "Loot from this cleared pass." : "Loot kept from this run."}</p>
    <p class="stats">Gold +${loot.gold}${battery}</p>
    <h3>Items</h3>
    <ul>${items || `<li class="muted">No items dropped.</li>`}</ul>
    <h3>Gems</h3>
    <ul>${gems || `<li class="muted">No gems dropped.</li>`}</ul>
    <h3>Fragments</h3>
    <ul>${fragments || `<li class="muted">No fragments dropped.</li>`}</ul>
  `;
}

/** Merge 5 matching items, or 3 identical gems, from the shared stash. */
export function renderBlacksmith(root: HTMLElement, player: PlayerState, rng: Rng, onChange: () => void): void {
  const itemGroups = mergeGroups(player.inventory)
    .map((group) => {
      const sample = group[0]!;
      const ids = group.slice(0, 5).map((item) => item.id).join(",");
      return `<button type="button" data-merge-items="${ids}">Merge 5 ${escapeHtml(sample.name)} (${escapeHtml(sample.rarity)})</button>`;
    })
    .join("");
  const gemGroups = gemMergeGroups(player.gems)
    .map((group) => {
      const sample = group[0]!;
      const ids = group.slice(0, 3).map((gem) => gem.id).join(",");
      return `<button type="button" data-merge-gems="${ids}">Merge 3 ${escapeHtml(sample.name)} Lv.${sample.level}</button>`;
    })
    .join("");

  root.innerHTML = `
    <h2>Blacksmith</h2>
    <p class="muted">Five matching items become the next rarity. Three identical gems combine.</p>
    <div class="craft-list">
      <h3>Items</h3>
      ${itemGroups || `<p class="muted">Need 5 of the same item and rarity.</p>`}
      <h3>Gems</h3>
      ${gemGroups || `<p class="muted">Need 3 identical gems.</p>`}
    </div>
    <p class="warn bag-warn" hidden></p>
  `;

  const warn = root.querySelector<HTMLElement>(".bag-warn");
  const fail = (error: unknown) => {
    if (!warn) return;
    warn.hidden = false;
    warn.textContent = error instanceof Error ? error.message : "Merge failed.";
  };
  root.querySelectorAll<HTMLButtonElement>("[data-merge-items]").forEach((btn) => {
    btn.addEventListener("click", () => {
      try {
        mergeItems(player, btn.dataset.mergeItems!.split(","), rng);
        onChange();
      } catch (error) {
        fail(error);
      }
    });
  });
  root.querySelectorAll<HTMLButtonElement>("[data-merge-gems]").forEach((btn) => {
    btn.addEventListener("click", () => {
      try {
        mergePlayerGems(player, btn.dataset.mergeGems!.split(","));
        onChange();
      } catch (error) {
        fail(error);
      }
    });
  });
}

/** Merge 3 copies of the same hero below mythic. */
export function renderHideout(root: HTMLElement, player: PlayerState, onChange: () => void): void {
  const heroBuckets = new Map<string, typeof player.heroes>();
  for (const hero of player.heroes) {
    const key = `${hero.defId}:${hero.rarity}`;
    const list = heroBuckets.get(key) ?? [];
    list.push(hero);
    heroBuckets.set(key, list);
  }
  const heroGroups = [...heroBuckets.values()]
    .filter((group) => group.length >= HERO_MERGE.inputCount && group[0]!.rarity !== "mythic")
    .map((group) => {
      const sample = group[0]!;
      const ids = group.slice(0, HERO_MERGE.inputCount).map((hero) => hero.id).join(",");
      const name = heroDef(sample.defId).name;
      return `<button type="button" data-merge-heroes="${ids}">Merge 3 ${escapeHtml(name)} (${escapeHtml(sample.rarity)})</button>`;
    })
    .join("");

  root.innerHTML = `
    <h2>Hideout</h2>
    <p class="muted">Three copies of the same hero, below mythic, upgrade to the next rarity.</p>
    <div class="craft-list">
      ${heroGroups || `<p class="muted">Need 3 copies of the same hero below mythic.</p>`}
    </div>
    <p class="warn bag-warn" hidden></p>
  `;

  const warn = root.querySelector<HTMLElement>(".bag-warn");
  root.querySelectorAll<HTMLButtonElement>("[data-merge-heroes]").forEach((btn) => {
    btn.addEventListener("click", () => {
      try {
        mergeHeroes(player, btn.dataset.mergeHeroes!.split(","));
        onChange();
      } catch (error) {
        if (!warn) return;
        warn.hidden = false;
        warn.textContent = error instanceof Error ? error.message : "Merge failed.";
      }
    });
  });
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);
}
