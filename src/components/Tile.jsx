import { forwardRef } from 'react';
import * as Tooltip from '@radix-ui/react-tooltip';
import { safeColor, initials } from '../lib/format.js';

// Tooltip around any element (the element must accept a ref). content: nodes, or null for none.
export function Tip({ content, children, side = 'top' }) {
  if (!content) return children;
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content className="tip" side={side} sideOffset={8} collisionPadding={6}>{content}</Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

export function Logo({ model, lab, className }) {
  if (model.logo) return <img className={className} src={`/logos/${model.logo}.svg`} alt="" draggable="false" loading="lazy" />;
  return (
    <span className={`${className} mono`} style={{ background: safeColor(lab?.color) }}>{initials(lab?.name ?? model.name)}</span>
  );
}

// A TierMaker-style square card: logo, name, optional NEW badge. Extra props go to the card element.
export const Tile = forwardRef(function Tile({ model, lab, className = '', style, children, ...rest }, ref) {
  return (
    <div
      ref={ref}
      className={`tile ${className}`.trim()}
      data-id={model.id}
      style={{ '--lab': safeColor(lab?.color), ...style }}
      aria-label={`${model.name}（${lab?.name ?? model.lab}）`}
      {...rest}
    >
      <Logo model={model} lab={lab} className="tile-logo" />
      <span className="tile-name">{model.name}</span>
      {model.isNew && <span className="badge-new">NEW</span>}
      {children}
    </div>
  );
});
