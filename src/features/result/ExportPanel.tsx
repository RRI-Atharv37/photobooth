import { useEffect, useRef, useState } from 'preact/hooks';
import { usesRecorder, type AnimationFormat } from '../../core/export/animation';
import type { StripDesign } from '../../core/strip/types';
import { debugEnabled } from '../../debug/log';
import type { SlotCapture } from '../booth/shootSession';
import type { StripSession } from '../review/stripSession';
import { exportAnimation, loadExportOptions, type ExportOptions } from './exportSession';

interface ExportPanelProps {
  design: StripDesign;
  slots: SlotCapture[];
  session: StripSession;
}

const LABELS: Record<AnimationFormat, string> = {
  mp4: 'MP4',
  webm: 'WebM',
  gif: 'GIF',
  webp: 'WebP',
};

export function ExportPanel({ design, slots, session }: ExportPanelProps) {
  const [options, setOptions] = useState<ExportOptions | null>(null);
  const [forwardOnly, setForwardOnly] = useState(false);
  const [active, setActive] = useState<{ format: AnimationFormat; progress: number } | null>(null);
  const [message, setMessage] = useState('');
  const controller = useRef<AbortController | null>(null);

  useEffect(() => {
    let current = true;
    void loadExportOptions(session, design, slots).then((loaded) => {
      if (current) setOptions(loaded);
    });
    return () => {
      current = false;
      controller.current?.abort();
    };
  }, [session, design, slots]);

  const start = (format: AnimationFormat) => {
    if (!options) return;
    const abort = new AbortController();
    controller.current = abort;
    setMessage('');
    setActive({ format, progress: 0 });
    exportAnimation(
      session,
      design,
      slots,
      options,
      format,
      !forwardOnly,
      (progress) => {
        setActive({ format, progress });
      },
      abort.signal,
    )
      .then((result) => {
        if (debugEnabled) {
          setMessage(
            `${LABELS[format]}: ${(result.bytes / 1024).toFixed(0)} KB in ${(result.ms / 1000).toFixed(1)} s`,
          );
        }
      })
      .catch((error: unknown) => {
        if (abort.signal.aborted) return;
        setMessage(`Could not make the ${LABELS[format]} file. ${String(error)}`);
      })
      .finally(() => {
        controller.current = null;
        setActive(null);
      });
  };

  return (
    <section class="export-panel" aria-labelledby="export-heading">
      <h2 id="export-heading">Live strip</h2>
      {options === null ? (
        <p>Checking what this browser can save...</p>
      ) : (
        <>
          <label class="export-panel__toggle">
            <input
              type="checkbox"
              checked={forwardOnly}
              disabled={active !== null}
              onChange={(event) => {
                setForwardOnly(event.currentTarget.checked);
              }}
            />
            Forward only (no reverse)
          </label>
          <div class="export-panel__formats">
            {options.formats.map((format) => (
              <button
                key={format}
                type="button"
                class="btn btn--ghost"
                disabled={active !== null}
                onClick={() => {
                  start(format);
                }}
              >
                {LABELS[format]}
                {usesRecorder(format, options.caps) && ' (real time)'}
              </button>
            ))}
          </div>
        </>
      )}
      {active && (
        <div class="export-panel__progress">
          <progress max={1} value={active.progress}>
            {Math.round(active.progress * 100)}%
          </progress>
          <span aria-live="polite">
            Making {LABELS[active.format]}, {Math.round(active.progress * 100)}%
          </span>
          <button
            type="button"
            class="btn btn--ghost"
            onClick={() => {
              controller.current?.abort();
            }}
          >
            Cancel
          </button>
        </div>
      )}
      {message !== '' && (
        <p class="export-panel__message" role="status">
          {message}
        </p>
      )}
    </section>
  );
}
