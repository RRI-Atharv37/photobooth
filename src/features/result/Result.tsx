import { useEffect, useRef, useState } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import { design as designSignal, shotAt } from '../../app/stores';
import { downloadCanvas, exportFilename } from '../../core/export/still';
import { renderPrintSheet } from '../../core/strip/printSheet';
import type { StripDesign } from '../../core/strip/types';
import { Button } from '../common/Button';
import { keepShoot, releaseShoot, shoot, type SlotCapture } from '../booth/shootSession';
import { createStripSession } from '../review/stripSession';
import { ExportPanel } from './ExportPanel';
import { LivePlayer } from './LivePlayer';

const JPEG_STRIP_QUALITY = 0.92;
const JPEG_SHEET_QUALITY = 0.95;

function ResultBody({ design, slots }: { design: StripDesign; slots: SlotCapture[] }) {
  const { route } = useLocation();
  const [session] = useState(createStripSession);
  const stripRef = useRef<HTMLCanvasElement | null>(null);
  const [stillReady, setStillReady] = useState(false);

  useEffect(() => {
    let current = true;
    void session.render(design, slots).then((strip) => {
      if (!current) return;
      stripRef.current = strip;
      setStillReady(true);
    });
    return () => {
      current = false;
    };
  }, [session, design, slots]);

  useEffect(
    () => () => {
      session.dispose();
    },
    [session],
  );

  const exportStrip = (type: 'image/png' | 'image/jpeg') => {
    const strip = stripRef.current;
    if (!strip) return;
    const png = type === 'image/png';
    void downloadCanvas(
      strip,
      type,
      png ? undefined : JPEG_STRIP_QUALITY,
      exportFilename(shotAt.peek(), 'strip', png ? 'png' : 'jpg'),
    );
  };

  const exportSheet = () => {
    const strip = stripRef.current;
    if (!strip) return;
    void downloadCanvas(
      renderPrintSheet(strip, design),
      'image/jpeg',
      JPEG_SHEET_QUALITY,
      exportFilename(shotAt.peek(), 'sheet', 'jpg'),
    );
  };

  return (
    <main class="page result">
      <h1>Your strip is ready!</h1>
      <div class="review__layout">
        <LivePlayer design={design} slots={slots} session={session} />
        <div class="result__side">
          <section class="export-panel" aria-labelledby="stills-heading">
            <h2 id="stills-heading">Photos</h2>
            <div class="export-panel__formats">
              <button
                type="button"
                class="btn"
                disabled={!stillReady}
                onClick={() => {
                  exportStrip('image/png');
                }}
              >
                Strip (PNG)
              </button>
              <button
                type="button"
                class="btn btn--ghost"
                disabled={!stillReady}
                onClick={() => {
                  exportStrip('image/jpeg');
                }}
              >
                JPEG
              </button>
              <button
                type="button"
                class="btn btn--ghost"
                disabled={!stillReady}
                onClick={exportSheet}
              >
                Print sheet
              </button>
            </div>
          </section>
          <ExportPanel design={design} slots={slots} session={session} />
        </div>
      </div>
      <div class="review__actions">
        <Button
          variant="ghost"
          onClick={() => {
            keepShoot.value = true;
            route('/review');
          }}
        >
          Edit strip
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            route('/booth');
          }}
        >
          Shoot again
        </Button>
      </div>
    </main>
  );
}

export function Result() {
  const { route } = useLocation();
  const state = shoot.value;
  const design = designSignal.value;
  const ready = state.phase === 'done' && design !== null;

  useEffect(() => {
    if (!ready) route('/', true);
  }, [ready, route]);

  useEffect(() => releaseShoot, []);

  if (!design || !ready) return null;
  return <ResultBody design={design} slots={state.slots} />;
}
