// "Your own" header, drawn small: drag a piece to the left, the middle, the right or the row below. A press opens the
// piece, where the same choice is a row of buttons for anyone who doesn't drag. What a move writes: headerPanel.ts.
import type { ReactNode } from "react";
import { closestCenter, DndContext, pointerWithin, useDroppable, type CollisionDetection, type DragEndEvent } from "@dnd-kit/core";
import { rectSortingStrategy, SortableContext, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { HEADER_SPOTS, spotOf, type HeaderPlaces, type HeaderSpot, type PlacedPiece } from "../../features/site/headerPlaces";
import { useListSensors } from "../dndSortable";
import { placedName, SPOT_NAMES } from "./headerPanel";

const isSpot = (id: string): id is `spot:${HeaderSpot}` => id.startsWith("spot:");
/** The piece under the pointer, else the spot it is in, else (from the keyboard) whatever is nearest. */
const nearest: CollisionDetection = args => {
  const under = pointerWithin(args), piece = under.find(c => !isSpot(String(c.id)));
  return piece ? [piece] : under.length ? under : closestCenter(args);
};

function Piece({ id, onOpen }: { id: PlacedPiece; onOpen: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  return <button ref={setNodeRef} type="button" className="studio-board-piece" data-board-piece={id} data-dragging={isDragging || undefined}
    style={{ transform: CSS.Translate.toString(transform), transition, touchAction: "none" }} {...attributes} {...listeners}
    title="Drag to move it, press to open it" onClick={onOpen}>{placedName(id)}</button>;
}

function Spot({ spot, children, empty }: { spot: HeaderSpot; children: ReactNode; empty: boolean }) {
  const { setNodeRef, isOver } = useDroppable({ id: `spot:${spot}` });
  return <div ref={setNodeRef} className="studio-board-spot" role="group" aria-label={SPOT_NAMES[spot]} data-board-spot={spot} data-over={isOver || undefined} data-empty={empty || undefined}>
    <small aria-hidden="true">{SPOT_NAMES[spot]}</small>{children}
  </div>;
}

export function StudioHeaderBoard({ places, onPlace, onOpen }: {
  places: HeaderPlaces; onPlace: (id: PlacedPiece, spot: HeaderSpot, before: PlacedPiece | null) => void; onOpen: (id: PlacedPiece) => void;
}) {
  const sensors = useListSensors();
  const drop = ({ active, over }: DragEndEvent) => {
    const id = String(active.id) as PlacedPiece, target = over && String(over.id);
    if (!target || target === id) return;
    if (isSpot(target)) {
      const spot = target.slice(5) as HeaderSpot;
      if (places[spot].at(-1) !== id) onPlace(id, spot, null);
      return;
    }
    const to = target as PlacedPiece, spot = spotOf(places, to), list = places[spot], from = list.indexOf(id), at = list.indexOf(to);
    // Dropped on a piece further along the same spot, it lands after that piece, as the row shows while dragging.
    onPlace(id, spot, from >= 0 && from < at ? list[at + 1] ?? null : to);
  };
  return <DndContext sensors={sensors} collisionDetection={nearest} onDragEnd={drop}>
    <div className="studio-board" data-studio-header-board>
      {HEADER_SPOTS.map(spot => <SortableContext key={spot} items={places[spot]} strategy={rectSortingStrategy}>
        <Spot spot={spot} empty={!places[spot].length}>{places[spot].map(id => <Piece key={id} id={id} onOpen={() => onOpen(id)} />)}</Spot>
      </SortableContext>)}
    </div>
  </DndContext>;
}
