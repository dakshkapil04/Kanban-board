'use strict';

// ---------------------------------------------------------------------------
// Sorting algorithms are implemented as generator functions. Each yielded
// step describes one atomic visual event (a comparison, a swap, an
// overwrite, a pivot selection, or a "this index is now final" marker).
// This keeps the animation player completely decoupled from the sorting
// logic: any algorithm that speaks this small step protocol can be plugged
// into the same renderer.
// ---------------------------------------------------------------------------

function* bubbleSort(arr) {
  const n = arr.length;
  for (let i = 0; i < n - 1; i++) {
    let swappedAny = false;
    for (let j = 0; j < n - i - 1; j++) {
      yield { type: 'compare', indices: [j, j + 1] };
      if (arr[j] > arr[j + 1]) {
        [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];
        swappedAny = true;
        yield { type: 'swap', indices: [j, j + 1] };
      }
    }
    yield { type: 'sorted', index: n - i - 1 };
    if (!swappedAny) break;
  }
  for (let i = 0; i < n; i++) yield { type: 'sorted', index: i };
}

function* selectionSort(arr) {
  const n = arr.length;
  for (let i = 0; i < n; i++) {
    let minIdx = i;
    for (let j = i + 1; j < n; j++) {
      yield { type: 'compare', indices: [minIdx, j] };
      if (arr[j] < arr[minIdx]) minIdx = j;
    }
    if (minIdx !== i) {
      [arr[i], arr[minIdx]] = [arr[minIdx], arr[i]];
      yield { type: 'swap', indices: [i, minIdx] };
    }
    yield { type: 'sorted', index: i };
  }
}

function* insertionSort(arr) {
  const n = arr.length;
  yield { type: 'sorted', index: 0 };
  for (let i = 1; i < n; i++) {
    let j = i;
    while (j > 0) {
      yield { type: 'compare', indices: [j - 1, j] };
      if (arr[j - 1] > arr[j]) {
        [arr[j - 1], arr[j]] = [arr[j], arr[j - 1]];
        yield { type: 'swap', indices: [j - 1, j] };
        j--;
      } else {
        break;
      }
    }
    for (let k = 0; k <= i; k++) yield { type: 'sorted', index: k };
  }
}

function* mergeSort(arr) {
  yield* mergeSortRange(arr, 0, arr.length - 1);
  for (let i = 0; i < arr.length; i++) yield { type: 'sorted', index: i };
}

function* mergeSortRange(arr, left, right) {
  if (left >= right) return;
  const mid = Math.floor((left + right) / 2);
  yield* mergeSortRange(arr, left, mid);
  yield* mergeSortRange(arr, mid + 1, right);
  yield* merge(arr, left, mid, right);
}

function* merge(arr, left, mid, right) {
  const leftPart = arr.slice(left, mid + 1);
  const rightPart = arr.slice(mid + 1, right + 1);
  let i = 0, j = 0, k = left;
  while (i < leftPart.length && j < rightPart.length) {
    yield { type: 'compare', indices: [left + i, mid + 1 + j] };
    if (leftPart[i] <= rightPart[j]) {
      arr[k] = leftPart[i++];
    } else {
      arr[k] = rightPart[j++];
    }
    yield { type: 'overwrite', index: k, value: arr[k] };
    k++;
  }
  while (i < leftPart.length) {
    arr[k] = leftPart[i++];
    yield { type: 'overwrite', index: k, value: arr[k] };
    k++;
  }
  while (j < rightPart.length) {
    arr[k] = rightPart[j++];
    yield { type: 'overwrite', index: k, value: arr[k] };
    k++;
  }
}

function* quickSort(arr) {
  yield* quickSortRange(arr, 0, arr.length - 1);
  for (let i = 0; i < arr.length; i++) yield { type: 'sorted', index: i };
}

function* quickSortRange(arr, low, high) {
  if (low >= high) {
    if (low === high) yield { type: 'sorted', index: low };
    return;
  }
  const pivotIndex = yield* partition(arr, low, high);
  yield* quickSortRange(arr, low, pivotIndex - 1);
  yield* quickSortRange(arr, pivotIndex + 1, high);
}

function* partition(arr, low, high) {
  const pivotValue = arr[high];
  yield { type: 'pivot', index: high };
  let i = low - 1;
  for (let j = low; j < high; j++) {
    yield { type: 'compare', indices: [j, high] };
    if (arr[j] < pivotValue) {
      i++;
      if (i !== j) {
        [arr[i], arr[j]] = [arr[j], arr[i]];
        yield { type: 'swap', indices: [i, j] };
      }
    }
  }
  [arr[i + 1], arr[high]] = [arr[high], arr[i + 1]];
  yield { type: 'swap', indices: [i + 1, high] };
  yield { type: 'sorted', index: i + 1 };
  return i + 1;
}

const ALGORITHMS = {
  bubble: { label: 'BUBBLE', run: bubbleSort },
  selection: { label: 'SELECTION', run: selectionSort },
  insertion: { label: 'INSERTION', run: insertionSort },
  merge: { label: 'MERGE', run: mergeSort },
  quick: { label: 'QUICK', run: quickSort },
};

// ---------------------------------------------------------------------------
// UI / animation player
// ---------------------------------------------------------------------------

const barsEl = document.getElementById('bars');
const algorithmSelect = document.getElementById('algorithm-select');
const sizeSlider = document.getElementById('size-slider');
const sizeValueEl = document.getElementById('size-value');
const speedSlider = document.getElementById('speed-slider');
const speedValueEl = document.getElementById('speed-value');
const shuffleBtn = document.getElementById('shuffle-btn');
const playBtn = document.getElementById('play-btn');
const readoutAlgo = document.getElementById('readout-algo');
const readoutComparisons = document.getElementById('readout-comparisons');
const readoutSwaps = document.getElementById('readout-swaps');
const readoutStatus = document.getElementById('readout-status');

const SPEED_LABELS = { 1: 'Slow', 2: 'Medium', 3: 'Fast', 4: 'Turbo' };
const SPEED_DELAYS_MS = { 1: 120, 2: 45, 3: 15, 4: 2 };

let array = [];
let barEls = [];
let isPlaying = false;
let stopRequested = false;

function randomArray(size) {
  return Array.from({ length: size }, () => Math.floor(Math.random() * 96) + 4);
}

function renderBars() {
  barsEl.innerHTML = '';
  barEls = array.map((value) => {
    const bar = document.createElement('div');
    bar.className = 'bar';
    bar.style.height = value + '%';
    barsEl.appendChild(bar);
    return bar;
  });
}

function resetArray() {
  const size = Number(sizeSlider.value);
  array = randomArray(size);
  renderBars();
  readoutComparisons.textContent = '0000';
  readoutSwaps.textContent = '0000';
  readoutStatus.textContent = 'IDLE';
}

function pad4(n) {
  return String(n).padStart(4, '0');
}

function clearMarks() {
  barEls.forEach((el) => el.classList.remove('compare', 'swap', 'pivot'));
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function play() {
  if (isPlaying) return;
  isPlaying = true;
  stopRequested = false;
  playBtn.textContent = '■ Stop';
  playBtn.classList.add('playing');
  shuffleBtn.disabled = true;
  algorithmSelect.disabled = true;
  sizeSlider.disabled = true;
  readoutStatus.textContent = 'RUNNING';

  const algoKey = algorithmSelect.value;
  readoutAlgo.textContent = ALGORITHMS[algoKey].label;

  let comparisons = 0;
  let swaps = 0;
  const workingArray = array.slice();
  const generator = ALGORITHMS[algoKey].run(workingArray);
  const delay = SPEED_DELAYS_MS[speedSlider.value];

  for (const step of generator) {
    if (stopRequested) break;
    clearMarks();

    if (step.type === 'compare') {
      comparisons++;
      readoutComparisons.textContent = pad4(comparisons);
      step.indices.forEach((i) => barEls[i].classList.add('compare'));
    } else if (step.type === 'swap') {
      swaps++;
      readoutSwaps.textContent = pad4(swaps);
      const [i, j] = step.indices;
      [array[i], array[j]] = [array[j], array[i]];
      barEls[i].style.height = array[i] + '%';
      barEls[j].style.height = array[j] + '%';
      barEls[i].classList.add('swap');
      barEls[j].classList.add('swap');
    } else if (step.type === 'overwrite') {
      swaps++;
      readoutSwaps.textContent = pad4(swaps);
      array[step.index] = step.value;
      barEls[step.index].style.height = step.value + '%';
      barEls[step.index].classList.add('swap');
    } else if (step.type === 'pivot') {
      barEls[step.index].classList.add('pivot');
    } else if (step.type === 'sorted') {
      barEls[step.index].classList.add('sorted');
    }

    if (delay > 0) {
      await sleep(delay);
    } else {
      await Promise.resolve();
    }
  }

  clearMarks();
  isPlaying = false;
  playBtn.textContent = '▶ Run';
  playBtn.classList.remove('playing');
  shuffleBtn.disabled = false;
  algorithmSelect.disabled = false;
  sizeSlider.disabled = false;
  readoutStatus.textContent = stopRequested ? 'STOPPED' : 'SORTED';
}

function stop() {
  stopRequested = true;
}

// ---------------------------------------------------------------------------
// Event wiring
// ---------------------------------------------------------------------------

sizeSlider.addEventListener('input', () => {
  sizeValueEl.textContent = sizeSlider.value;
  if (!isPlaying) resetArray();
});

speedSlider.addEventListener('input', () => {
  speedValueEl.textContent = SPEED_LABELS[speedSlider.value];
});

shuffleBtn.addEventListener('click', () => {
  if (!isPlaying) resetArray();
});

playBtn.addEventListener('click', () => {
  if (isPlaying) {
    stop();
  } else {
    play();
  }
});

algorithmSelect.addEventListener('change', () => {
  readoutAlgo.textContent = ALGORITHMS[algorithmSelect.value].label;
});

// Initial paint
speedValueEl.textContent = SPEED_LABELS[speedSlider.value];
readoutAlgo.textContent = ALGORITHMS[algorithmSelect.value].label;
resetArray();
