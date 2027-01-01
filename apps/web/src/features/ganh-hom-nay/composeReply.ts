import { copy, type CopyId } from "./copy";
import { hasStep, isItemCode, isSensitive, ITEM_CODES, itemIds, lightSpeaks, MAX_ITEMS, templateOf, type ItemCode } from "./items";

export const WEIGHTS = ["light", "heavy", "too_heavy"] as const;
export const WANTS = ["listen", "first_step", "rest"] as const;
export type Weight = (typeof WEIGHTS)[number];
export type Want = (typeof WANTS)[number];

export type Selection = {
  /** 1 to 3 different items, in the order the reader picked them. */
  items: readonly ItemCode[];
  weight: Weight;
  want: Want;
  /** Which picked item the offers come from. "Đổi việc khác" adds one. Default 0 (the first picked). */
  variant?: number;
};

export type Offer = { kind: "step" | "light"; label: string; text: string };

export type ComposedReply = {
  kind: "listen" | "rest" | "offer";
  /** Whole sentences, in reading order: the lead naming what was picked, then the answer. */
  lines: string[];
  offerHeading: string | null;
  offers: Offer[];
  /** A ready-made sentence to copy, with the way out that goes with it. Never for a sensitive pick. */
  template: { text: string; exit: string | null } | null;
  /** Only after the reader presses the button (AC-B14). Never holds an item. */
  listener: { button: string; sentence: string; nobody: string } | null;
  /** More than one item picked: "Đổi việc khác" has somewhere to go. */
  canChange: boolean;
  truth: string;
  /** Registry id of every sentence used, for the export and for checking copy. */
  ids: CopyId[];
};

/**
 * US-29: the reply, built on the device from exactly what the reader picked. A pure function: the
 * same selection gives the same words; it reads no clock, no randomness, no network, no storage.
 * Nothing outside the picked buttons is mentioned (AC-B10, AC-B11).
 */
export function composeReply(selection: Selection): ComposedReply {
  const items = selection.items;
  if (items.length < 1 || items.length > MAX_ITEMS) throw new RangeError("pick 1 to 3 items");
  if (new Set(items).size !== items.length || !items.every(isItemCode)) throw new RangeError("items must be different known codes");
  if (!WEIGHTS.includes(selection.weight) || !WANTS.includes(selection.want)) throw new RangeError("unknown weight or want");
  if (items.includes("unnamed") && items.length > 1) throw new RangeError("'unnamed' stands alone");

  const used: CopyId[] = [];
  const say = (id: CopyId): string => {
    used.push(id);
    return copy(id);
  };

  const names = items.map((code) => say(itemIds(code).short)).join(", ");
  const lines = [`${say("web.backpack.reply.lead")} ${names}.`];
  // One line that answers one picked item, so two different picks do not read the same. It follows the item
  // whose small thing is shown ("Đổi việc khác" moves both); it says nothing about causes (AC-B10).
  const variant = Number.isInteger(selection.variant) && (selection.variant ?? 0) >= 0 ? (selection.variant ?? 0) : 0;
  const primary = items[variant % items.length];
  const ack = itemIds(primary).ack;
  if (ack) lines.push(say(ack));
  if (items[0] === "unnamed") lines.push(say("web.backpack.reply.unnamed"));
  lines.push(say(`web.backpack.weight.${selection.weight}.ack` as CopyId));

  type Rest = Pick<ComposedReply, "kind"> & Partial<Omit<ComposedReply, "kind" | "lines" | "truth" | "ids">>;
  const finish = (rest: Rest): ComposedReply => {
    const truth = say("web.backpack.reply.truth");
    return {
      offerHeading: null,
      offers: [],
      template: null,
      listener: null,
      canChange: false,
      ...rest,
      lines,
      truth,
      ids: used,
    };
  };

  if (selection.want === "listen") {
    lines.push(say("web.backpack.want.listen.close"));
    return finish({
      kind: "listen",
      listener: {
        button: say("web.backpack.listener.button"),
        sentence: say("web.backpack.listener.sentence"),
        nobody: say("web.backpack.listener.nobody"),
      },
    });
  }

  if (selection.want === "rest") {
    lines.push(say("web.backpack.want.rest.close"));
    return finish({ kind: "rest" });
  }

  // first_step: one or two small things from the picked item, never more than the reader can hold.
  const sensitive = items.some(isSensitive);
  // AC-B16: any sensitive item anywhere in the pick keeps the whole reply to the light version.
  const lightOnly = selection.weight === "too_heavy" || !hasStep(primary) || sensitive;
  const ids = itemIds(primary);

  const offers: Offer[] = [];
  if (lightOnly) {
    lines.push(say("web.backpack.offer.light_only"));
  } else if (ids.step) {
    offers.push({ kind: "step", label: say("web.backpack.offer.step.label"), text: say(ids.step) });
  }
  // AC-B16: next to a sensitive item no light offer suggests saying something to someone, now or later. When the
  // first item's light version does, the first sensitive item's own light version (a private pause) is shown.
  const lightOwner = sensitive && lightSpeaks(primary) ? (items.find(isSensitive) ?? primary) : primary;
  offers.push({ kind: "light", label: say("web.backpack.offer.light.label"), text: say(itemIds(lightOwner).light) });
  const offerHeading = offers.length > 1 ? say("web.backpack.offer.heading") : null;

  // A ready-made sentence only when nothing sensitive was picked and the load is not "Nặng quá" (AC-B16, AC-B17).
  let template: ComposedReply["template"] = null;
  if (!sensitive && selection.weight !== "too_heavy") {
    const owner = [primary, ...items.filter((code) => code !== primary)].find((code) => templateOf(code));
    const spec = owner ? templateOf(owner) : undefined;
    const templateId = owner ? itemIds(owner).template : null;
    if (owner && spec && templateId) {
      const text = say(templateId);
      const exit = spec.exit ? say(`web.backpack.exit.${spec.exit}` as CopyId) : null;
      template = { text, exit };
    }
  }

  return finish({ kind: "offer", offerHeading, offers, template, canChange: items.length > 1 });
}

/** Every set of 1 to 3 items in list order: the reply export and the all-combinations check use it. */
export function* itemSets(): Generator<ItemCode[]> {
  const codes = ITEM_CODES.filter((code) => code !== "unnamed");
  for (let a = 0; a < codes.length; a += 1) {
    yield [codes[a]];
    for (let b = a + 1; b < codes.length; b += 1) {
      yield [codes[a], codes[b]];
      for (let c = b + 1; c < codes.length; c += 1) yield [codes[a], codes[b], codes[c]];
    }
  }
  yield ["unnamed"];
}
