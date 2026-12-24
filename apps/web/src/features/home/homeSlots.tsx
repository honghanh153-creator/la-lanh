import { Component, type ReactNode } from "react";

import { homeSlotBlocks, type HomeSlotName, type HomeSlotProps } from "./homeSlotBlocks";

class SlotBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function HomeSlot({ name, noteDate }: { name: HomeSlotName; noteDate: string }) {
  const Block = homeSlotBlocks[name];
  if (!Block) return null;
  return (
    <SlotBoundary>
      <div {...(name === "pack" ? { "data-home-block": "pack" } : { "data-home-slot": name })}>
        <Block noteDate={noteDate} />
      </div>
    </SlotBoundary>
  );
}

export function HomePackSlot({ noteDate }: HomeSlotProps) {
  return <HomeSlot name="pack" noteDate={noteDate} />;
}

export function HomeAnglesSlot({ noteDate }: HomeSlotProps) {
  return <HomeSlot name="angles" noteDate={noteDate} />;
}
