# Bordplan (seating plan)

What each file does:

| File                 | What it does                                                                   |
| -------------------- | ------------------------------------------------------------------------------ |
| `FloorPlanner.tsx`   | Holds the room and puts the parts below together                               |
| `FloorToolbar.tsx`   | Title, undo, print and save                                                    |
| `CanvasControls.tsx` | Buttons to add tables and elements, and zoom                                   |
| `RoomCanvas.tsx`     | The drawing, including dragging                                                |
| `PieceShape.tsx`     | One table or element with its chairs                                           |
| `TableList.tsx`      | Seat list per table under the drawing, which is also what gets printed         |
| `PlanWarnings.tsx`   | Warnings: too big, overlapping, seats freed because a reply changed            |
| `RoomSize.tsx`       | Room size and the "Velg element" picker                                        |
| `PieceEditor.tsx`    | Settings for the selected table: name, size, rotation, chairs, seating         |
| `GuestChips.tsx`     | Guests without a chair, auto-seating, and including guests who haven't replied |
| `MetreInput.tsx`     | Number field in metres                                                         |

The rules (adding tables, seating people, auto-seating, clearing stale seats) are in
`src/lib/floor.ts`. They're tested in `tests/floor.test.ts` (`npm test`).
