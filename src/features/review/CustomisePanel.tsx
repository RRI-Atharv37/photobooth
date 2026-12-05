import { design as designSignal, shotAt } from '../../app/stores';
import { LOOK_ORDER, LOOKS } from '../../core/look/looks';
import type { FrameStyleId, LookId } from '../../core/look/types';
import { formatDateText } from '../../core/strip/dateStamp';
import {
  BORDER_SWATCHES,
  FRAME_COLORS,
  FRAME_STYLE_NAMES,
  FRAME_STYLE_ORDER,
} from '../../core/strip/frames';
import type { DateStampMode, DecorSetId, StripDesign } from '../../core/strip/types';

const CAPTION_MAX = 40;

const DATE_CHOICES: { value: DateStampMode; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'footer', label: 'Footer' },
  { value: 'digital-orange', label: 'Digital' },
];

const DECOR_CHOICES: { value: DecorSetId; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'stars', label: 'Stars' },
  { value: 'hearts', label: 'Hearts' },
  { value: 'tape', label: 'Tape' },
  { value: 'sprockets', label: 'Sprockets' },
];

function update(patch: Partial<StripDesign>): void {
  const current = designSignal.peek();
  if (current) designSignal.value = { ...current, ...patch };
}

interface ChoiceProps<T extends string | number> {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}

function Choice<T extends string | number>({ label, value, options, onChange }: ChoiceProps<T>) {
  return (
    <div class="customise__group" role="group" aria-label={label}>
      <span class="customise__label">{label}</span>
      <div class="customise__choices">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            class="review__look"
            aria-pressed={value === option.value}
            onClick={() => {
              onChange(option.value);
            }}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function CustomisePanel({ design, renderMs }: { design: StripDesign; renderMs: string }) {
  const { template } = design;
  const decorChoices = DECOR_CHOICES.filter(
    (choice) => choice.value !== 'sprockets' || template.copiesOnSheet === 2,
  );

  const chooseLook = (lookId: LookId) => {
    const { frameStyle } = LOOKS[lookId];
    update({ lookId, frameStyle, borderColor: FRAME_COLORS[frameStyle] });
  };
  const chooseFrame = (frameStyle: FrameStyleId) => {
    update({ frameStyle, borderColor: FRAME_COLORS[frameStyle] });
  };
  const chooseDate = (dateStamp: DateStampMode) => {
    update({ dateStamp, dateText: formatDateText(dateStamp, shotAt.peek()) });
  };

  return (
    <div class="customise">
      <Choice
        label="Look"
        value={design.lookId}
        options={LOOK_ORDER.map((id) => ({ value: id, label: LOOKS[id].name }))}
        onChange={chooseLook}
      />
      <Choice
        label="Frame"
        value={design.frameStyle}
        options={FRAME_STYLE_ORDER.map((id) => ({ value: id, label: FRAME_STYLE_NAMES[id] }))}
        onChange={chooseFrame}
      />
      <div class="customise__group" role="group" aria-label="Border colour">
        <span class="customise__label">Border colour</span>
        <div class="customise__choices">
          {BORDER_SWATCHES.map((swatch) => (
            <button
              key={swatch.color}
              type="button"
              class="customise__swatch"
              style={`background:${swatch.color}`}
              aria-label={swatch.name}
              aria-pressed={design.borderColor === swatch.color}
              onClick={() => {
                update({ borderColor: swatch.color });
              }}
            />
          ))}
        </div>
      </div>
      <Choice
        label="Date stamp"
        value={design.dateStamp}
        options={DATE_CHOICES}
        onChange={chooseDate}
      />
      <Choice
        label="Decor"
        value={design.decor}
        options={decorChoices}
        onChange={(decor) => {
          update({ decor });
        }}
      />
      {template.copiesOnSheet === 2 && (
        <Choice
          label="Copies on the print sheet"
          value={design.copies}
          options={[
            { value: 1, label: '1' },
            { value: 2, label: '2' },
          ]}
          onChange={(copies) => {
            update({ copies });
          }}
        />
      )}
      {template.captionMode !== 'none' && (
        <div class="customise__group">
          <span class="customise__label">Captions</span>
          {template.slots.map((_, i) => (
            <input
              key={i}
              class="customise__caption"
              type="text"
              maxLength={CAPTION_MAX}
              value={design.captions[i] ?? ''}
              aria-label={`Caption for shot ${String(i + 1)}`}
              placeholder={`Shot ${String(i + 1)}`}
              onInput={(event) => {
                const next = [...design.captions];
                next[i] = event.currentTarget.value;
                update({ captions: next });
              }}
            />
          ))}
        </div>
      )}
      {renderMs !== '' && <p class="customise__timing">{renderMs}</p>}
    </div>
  );
}
