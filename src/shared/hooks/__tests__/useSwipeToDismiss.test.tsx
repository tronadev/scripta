import { describe, it, expect, vi } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import { useRef } from "react";
import { useSwipeToDismiss } from "../useSwipeToDismiss";

function TestSheet({
  enabled = true,
  onDismiss,
  initialScrollTop = 0,
}: {
  enabled?: boolean;
  onDismiss: () => void;
  initialScrollTop?: number;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const swipe = useSwipeToDismiss({
    enabled,
    onDismiss,
    scrollContainerRef: scrollRef,
    thresholdPx: 80,
    velocityThreshold: Number.POSITIVE_INFINITY, // isolate distance threshold in synchronous jsdom tests
  });

  return (
    <div>
      <div data-testid="handle" {...swipe.handleProps}>
        Handle
      </div>
      <div
        data-testid="content"
        ref={(node) => {
          scrollRef.current = node;
          if (node) {
            Object.defineProperty(node, "scrollTop", {
              value: initialScrollTop,
              configurable: true,
            });
          }
        }}
        {...swipe.contentProps}
      >
        Content
      </div>
      <span data-testid="offset">{swipe.offsetY}</span>
    </div>
  );
}

describe("useSwipeToDismiss", () => {
  it("dismisses when dragging the handle past threshold", () => {
    const onDismiss = vi.fn();
    const { getByTestId } = render(<TestSheet onDismiss={onDismiss} />);
    const handle = getByTestId("handle");

    fireEvent.touchStart(handle, { touches: [{ clientX: 100, clientY: 100 }] });
    fireEvent.touchMove(handle, { touches: [{ clientX: 100, clientY: 200 }] });
    expect(Number(getByTestId("offset").textContent)).toBe(100);

    fireEvent.touchEnd(handle);
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(Number(getByTestId("offset").textContent)).toBe(0);
  });

  it("snaps back without dismissing when drag is below threshold", () => {
    const onDismiss = vi.fn();
    const { getByTestId } = render(<TestSheet onDismiss={onDismiss} />);
    const handle = getByTestId("handle");

    fireEvent.touchStart(handle, { touches: [{ clientX: 100, clientY: 100 }] });
    fireEvent.touchMove(handle, { touches: [{ clientX: 100, clientY: 140 }] });
    expect(Number(getByTestId("offset").textContent)).toBe(40);

    fireEvent.touchEnd(handle);
    expect(onDismiss).not.toHaveBeenCalled();
    expect(Number(getByTestId("offset").textContent)).toBe(0);
  });

  it("ignores content drag when scrollTop > 0", () => {
    const onDismiss = vi.fn();
    const { getByTestId } = render(
      <TestSheet onDismiss={onDismiss} initialScrollTop={48} />,
    );
    const content = getByTestId("content");

    fireEvent.touchStart(content, {
      touches: [{ clientX: 100, clientY: 100 }],
    });
    fireEvent.touchMove(content, {
      touches: [{ clientX: 100, clientY: 240 }],
    });
    expect(Number(getByTestId("offset").textContent)).toBe(0);

    fireEvent.touchEnd(content);
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it("ignores predominantly horizontal swipes", () => {
    const onDismiss = vi.fn();
    const { getByTestId } = render(<TestSheet onDismiss={onDismiss} />);
    const handle = getByTestId("handle");

    fireEvent.touchStart(handle, { touches: [{ clientX: 100, clientY: 100 }] });
    fireEvent.touchMove(handle, { touches: [{ clientX: 190, clientY: 120 }] });
    expect(Number(getByTestId("offset").textContent)).toBe(0);

    fireEvent.touchEnd(handle);
    expect(onDismiss).not.toHaveBeenCalled();
  });
});
