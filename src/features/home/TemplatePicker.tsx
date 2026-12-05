import { settings } from '../../app/stores';
import { layoutTemplate, TEMPLATE_ORDER } from '../../core/strip/templates';

const SPECS = TEMPLATE_ORDER.map((id) => ({ id, spec: layoutTemplate(id) }));

export function TemplatePicker() {
  const { templateId } = settings.value;
  return (
    <div class="template-picker" role="group" aria-label="Layout">
      {SPECS.map(({ id, spec }) => (
        <button
          key={id}
          type="button"
          class="look-picker__card"
          aria-pressed={templateId === id}
          onClick={() => {
            settings.value = { ...settings.value, templateId: id };
          }}
        >
          <svg
            class="template-picker__shape"
            viewBox={`0 0 ${String(spec.widthPx)} ${String(spec.heightPx)}`}
            aria-hidden="true"
          >
            <rect width={spec.widthPx} height={spec.heightPx} fill="var(--paper)" />
            {spec.slots.map(({ rect }, i) => (
              <rect key={i} x={rect.x} y={rect.y} width={rect.w} height={rect.h} fill="#888" />
            ))}
          </svg>
          <span class="look-picker__name">{spec.name}</span>
        </button>
      ))}
    </div>
  );
}
