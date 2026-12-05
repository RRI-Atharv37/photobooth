Best-of-burst evaluation

This measures how often a single shot catches a blink compared with the best-of-burst pick, and how closely the automatic pick matches a human choice. Nothing is uploaded and no frames are kept after the page closes.

How to run

1. `npm run dev`, then open `http://localhost:5173/dev/eval` (or any build with `?debug=1`).
2. Shoot a four-slot strip. Each slot keeps its 8 burst frames; frame 0 is the single-shot frame at the shutter.
3. In the labelling view, click every frame where someone's eyes are closed or the frame is otherwise bad. Choose your own pick for each slot. A runner-up is optional.
4. Save the session and repeat. Download the CSV and save it as `eval/results/best-of-burst-YYYYMMDD.csv`.

Protocol

- At least 10 strips (40 slots).
- Vary the lighting: daylight, a dim room, a lamp from the side.
- Include sessions where people blink naturally and do not try to hold their eyes open.
- One to three people, with and without glasses.
- Label without looking at which frame the app picked. The picks are tagged on screen, so judge the frames first.

Deriving the README numbers

Each row is one slot. With N rows:

- Single-shot closed-eye rate: rows with `singleClosed` true, divided by N.
- Best-of-burst closed-eye rate: rows with `autoClosed` true, divided by N.
- Agreement: rows with `agree` true, divided by N.
- Top 2: rows where `autoIndex` equals `humanIndex` or `humanSecondIndex`, divided by N.

Report N, the camera, the lighting and the number of people alongside the rates. Slots with `faces` equal to 0 can be excluded when stating the closed-eye rates; say so if you do.
