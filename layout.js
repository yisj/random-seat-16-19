// Classroom layout and team-slot rules, shared by the random draw page
// (index.html) and the rock-paper-scissors pick page (rps.html).

// 30 physical desks in the room; seats 29/30 sit where the door/screen leave
// a gap, so they're usually (but not always, once a student picks them) empty.
const GRID_LAYOUT = [
  [1, 2, 3, 4, 5, 6],
  [29, 7, 8, 9, 10, 11],
  [12, 30, 13, 14, 15, 16],
  [17, 18, 19, 20, 21, 22],
  [23, 24, 25, 26, 27, 28]
];

const ALL_SEAT_NUMBERS = GRID_LAYOUT.flat();

// Desks nobody sits at (row 5, right block). No slot may include them, so
// neither the draw nor the pick page ever puts a team there.
const BLOCKED_SEATS = new Set([26, 27, 28]);
const USABLE_SEAT_NUMBERS = ALL_SEAT_NUMBERS.filter((seat) => !BLOCKED_SEATS.has(seat));

function slotUsable(slot) {
  return slot.seats.every((seat) => !BLOCKED_SEATS.has(seat));
}
const ROW_COUNT = GRID_LAYOUT.length;

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Seating is by teams (짝). Each row is two 3-desk blocks split by the aisle.
// A 3-person team takes a whole block; a 2-person team takes a block's two
// outer desks (cols 0-1 or 4-5), leaving the aisle-side desk empty; pair
// teams left over once every block is used sit across the aisle on cols 2-3
// of a row that has no 3-person team. With 1 trio + 11 pairs and the blocked
// desks out, that's 1 trio, 8 outer pairs, 3 aisle pairs and 2 empty desks.
function slotKey(seats) {
  return [...seats].sort((a, b) => a - b).join(",");
}

function makeSlot(kind, row, side, seats) {
  return { kind, row, side, seats, key: slotKey(seats) };
}

function tripleSlot(row, side) {
  return makeSlot("triple", row, side, GRID_LAYOUT[row].slice(side * 3, side * 3 + 3));
}

function outerSlot(row, side) {
  const r = GRID_LAYOUT[row];
  return makeSlot("outer", row, side, side === 0 ? [r[0], r[1]] : [r[4], r[5]]);
}

function aisleSlot(row) {
  return makeSlot("aisle", row, null, [GRID_LAYOUT[row][2], GRID_LAYOUT[row][3]]);
}

// e.g. "1줄 왼쪽 (1·2)", "2줄 복도 (8·9)", "3줄 오른쪽 3인 (14·15·16)"
function slotLabel(slot) {
  const where = slot.kind === "aisle" ? "복도" : slot.side === 0 ? "왼쪽" : "오른쪽";
  const trio = slot.kind === "triple" ? " 3인" : "";
  return `${slot.row + 1}줄 ${where}${trio} (${slot.seats.join("·")})`;
}

const ALL_BLOCKS = [];
for (let row = 0; row < ROW_COUNT; row++) {
  for (const side of [0, 1]) ALL_BLOCKS.push({ row, side });
}

function combinations(items, k) {
  if (k === 0) return [[]];
  if (items.length < k) return [];
  const [first, ...rest] = items;
  return [
    ...combinations(rest, k - 1).map((c) => [first, ...c]),
    ...combinations(rest, k),
  ];
}

// Every way to lay out slots for this many trios and pairs: which blocks the
// trios take, then outer pairs in the remaining blocks, and only once those
// are all used up, aisle pairs in rows with no trio. Each layout has exactly
// one slot per team. With `freeAisles`, pairs may take aisle slots freely
// (any mix of outer and aisle slots), leaving outer slots empty instead.
function enumerateLayouts(tripleCount, pairCount, freeAisles = false) {
  const layouts = [];
  const tripleBlocksUsable = ALL_BLOCKS.filter((b) => slotUsable(tripleSlot(b.row, b.side)));
  for (const tripleBlocks of combinations(tripleBlocksUsable, tripleCount)) {
    const taken = new Set(tripleBlocks.map((b) => b.row + ":" + b.side));
    const triples = tripleBlocks.map((b) => tripleSlot(b.row, b.side));
    const outers = ALL_BLOCKS
      .filter((b) => !taken.has(b.row + ":" + b.side))
      .map((b) => outerSlot(b.row, b.side))
      .filter(slotUsable);
    const tripleRows = new Set(tripleBlocks.map((b) => b.row));
    const aisles = [];
    for (let row = 0; row < ROW_COUNT; row++) {
      if (!tripleRows.has(row) && slotUsable(aisleSlot(row))) aisles.push(aisleSlot(row));
    }

    if (freeAisles) {
      for (const pairs of combinations([...outers, ...aisles], pairCount)) layouts.push([...triples, ...pairs]);
    } else if (pairCount <= outers.length) {
      for (const pairs of combinations(outers, pairCount)) layouts.push([...triples, ...pairs]);
    } else {
      for (const extra of combinations(aisles, pairCount - outers.length)) {
        layouts.push([...triples, ...outers, ...extra]);
      }
    }
  }
  return layouts;
}

// Renders the 5x6 room into `target`. `labelFor(seat)` returns the text for
// an occupied desk, or a falsy value for an empty one. Empty blocked desks
// read "사용 금지"; an old arrangement that still has someone there shows them.
function renderSeatRows(target, labelFor, emptyLabel) {
  target.innerHTML = "";
  for (const row of GRID_LAYOUT) {
    const rowEl = document.createElement("div");
    rowEl.className = "row";
    row.forEach((seat, idx) => {
      const cell = document.createElement("div");
      cell.dataset.seat = seat;
      const name = labelFor(seat);
      if (name) {
        cell.className = "seat";
        cell.innerHTML = `<div class="num">${seat}</div><div class="name">${name}</div>`;
      } else if (BLOCKED_SEATS.has(seat)) {
        cell.className = "seat empty blocked";
        cell.innerHTML = `<div class="num">사용 금지</div>`;
      } else {
        cell.className = "seat empty";
        cell.innerHTML = `<div class="num">${emptyLabel}</div>`;
      }
      rowEl.appendChild(cell);
      if (idx === 2) {
        const aisle = document.createElement("div");
        aisle.className = "aisle";
        rowEl.appendChild(aisle);
      }
    });
    target.appendChild(rowEl);
  }
}
