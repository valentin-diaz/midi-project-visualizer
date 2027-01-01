/** The menu that moves the selected tracks to a group, to a new one, or out of theirs. */

import { DropdownMenu } from "radix-ui";
import { useRef } from "react";
import type { TrackGroup } from "../project-settings/project-settings";
import { blockRepeatedClick } from "../shared/block-repeated-click";

const ITEM_CLASSES =
  "cursor-pointer truncate rounded px-2 py-1 outline-none data-highlighted:bg-accent data-highlighted:text-accent-content";

interface MoveTracksMenuProps {
  groups: readonly TrackGroup[];
  onMoveToNewGroup: () => void;
  /** Null takes the tracks out of their groups. */
  onMove: (groupId: number | null) => void;
}

export function MoveTracksMenu({ groups, onMoveToNewGroup, onMove }: MoveTracksMenuProps) {
  const chosenMoveRef = useRef<(() => void) | null>(null);

  function chooseMove(move: () => void) {
    chosenMoveRef.current = move;
  }

  // An open menu keeps the focus to itself. Once closed, the name of a new group can take it.
  function handleMenuClosed(event: Event) {
    const move = chosenMoveRef.current;
    if (move) {
      chosenMoveRef.current = null;
      event.preventDefault();
      move();
    }
  }

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger className="shrink-0 cursor-pointer rounded border border-outline px-2 py-0.5 text-sm">
        Move to…
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          data-uses-arrow-keys
          align="end"
          sideOffset={4}
          className="max-h-(--radix-dropdown-menu-content-available-height) w-56 overflow-y-auto rounded border border-outline bg-surface-raised p-1 text-content text-sm"
          // The menu closes with the first click, and would leave the second one to the tracks.
          onClick={blockRepeatedClick}
          onCloseAutoFocus={handleMenuClosed}
        >
          <DropdownMenu.Item className={ITEM_CLASSES} onSelect={() => chooseMove(onMoveToNewGroup)}>
            New group
          </DropdownMenu.Item>
          {groups.length > 0 && (
            <>
              <DropdownMenu.Separator className="my-1 h-px bg-outline" />
              {groups.map(({ id, visibleName }) => (
                <DropdownMenu.Item
                  key={id}
                  className={ITEM_CLASSES}
                  onSelect={() => chooseMove(() => onMove(id))}
                >
                  {visibleName}
                </DropdownMenu.Item>
              ))}
              <DropdownMenu.Separator className="my-1 h-px bg-outline" />
              <DropdownMenu.Item
                className={ITEM_CLASSES}
                onSelect={() => chooseMove(() => onMove(null))}
              >
                Ungrouped
              </DropdownMenu.Item>
            </>
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
