import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import {
  Bug,
  Flower2,
  Gift,
  Minus,
  Plus,
  Scissors,
  Sparkles,
  Sprout,
  Trash2,
  Droplet,
  X,
} from 'lucide-react';
import { categories, defaults, departments, imageUrl, money, tasks, type Filter, type Product } from '@/lib/shop';

export function Picture({
  product,
  open,
  image,
}: {
  product: Product;
  open?: () => void;
  /** Show a gallery image instead of the main photo. */
  image?: number | string;
}) {
  const i = image ?? product.image;
  const style =
    typeof i === 'number'
      ? ({
          '--x': [0.25, 50, 99.75][i % 3] + '%',
          '--y': [0.25, 50, 99.75][Math.floor((i % 9) / 3)] + '%',
        } as CSSProperties)
      : {};
  const props = { className: 'visual ' + (typeof i === 'number' ? 'batch' + Math.floor(i / 9) : '') };
  const content =
    typeof i === 'number' ? (
      <span className="pack" style={style} />
    ) : (
      // Static export serves product photos as-is.
       
      <img src={imageUrl(i) || ''} alt={product.name} loading="lazy" decoding="async" />
    );
  return open ? (
    <button {...props} onClick={open} aria-label={'View ' + product.name}>
      {content}
    </button>
  ) : (
    <div {...props}>{content}</div>
  );
}

export function Quantity({
  name,
  n,
  set,
  max,
  min = 0,
}: {
  name: string;
  n: number;
  set: (n: number) => void;
  max: number;
  min?: number;
}) {
  return (
    <div className="stepper">
      <button disabled={n <= min} onClick={() => set(n - 1)} aria-label={'Decrease quantity of ' + name}>
        {n === 1 && !min ? <Trash2 size={16} /> : <Minus size={16} />}
      </button>
      <b aria-live="polite">{n}</b>
      <button
        disabled={n >= Math.min(99, max)}
        onClick={() => set(n + 1)}
        aria-label={'Increase quantity of ' + name}
      >
        <Plus size={16} />
      </button>
    </div>
  );
}

export function Sheet({
  title,
  kind,
  close,
  children,
  foot,
}: {
  title: string;
  kind: string;
  close: () => void;
  children: ReactNode;
  foot?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      id="sheet"
      aria-labelledby="dialogTitle"
      className={kind}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="panel">
        <div className="panel-head">
          <h2 id="dialogTitle">{title}</h2>
          <button className="plain close" onClick={close} aria-label="Close">
            <X />
          </button>
        </div>
        <div className="scroll">{children}</div>
        {foot && <div className="panel-foot">{foot}</div>}
      </div>
    </dialog>
  );
}

export function Filters({
  finder,
  current,
  apply,
  close,
  count,
}: {
  finder: boolean;
  current: Filter;
  apply: (f: Filter) => void;
  close: () => void;
  count: (f: Filter) => number;
}) {
  const [f, set] = useState(finder ? { ...defaults, space: current.space, task: current.task } : current);
  const n = count(f);
  const choice = (label: string, on: boolean, change: Partial<Filter>, icon?: ReactNode) => (
    <button
      key={label}
      className={'choice ' + (on ? 'selected' : '')}
      aria-pressed={on}
      onClick={() => set({ ...f, ...change })}
    >
      {icon}
      {label}
    </button>
  );
  const icons = [Sprout, Flower2, Bug, Droplet, Scissors, Gift];
  return (
    <Sheet
      kind="filters"
      title={finder ? 'Care finder' : 'Filters'}
      close={close}
      foot={
        <div className="row pair">
          <button className="underline" onClick={() => set(defaults)}>
            Reset
          </button>
          <button className="solid" disabled={!n || (finder && f.task < 0)} onClick={() => apply(f)}>
            {finder && f.task < 0
              ? 'Choose a task'
              : n
                ? n === 1
                  ? 'Show 1 product'
                  : 'Show ' + n + ' products'
                : 'No matches'}
          </button>
        </div>
      }
    >
      {finder && (
        <div className="find-intro">
          <Sparkles />
          Pick a space and a job to find the right supplies.
        </div>
      )}
      <div className="question">
        <h4>Growing space</h4>
        <div className="choices">
          {['', 'indoor', 'outdoor'].map((space, i) =>
            choice(['Either', 'Indoor', 'Outdoor'][i], space === f.space, { space }),
          )}
        </div>
      </div>
      {finder ? (
        <div className="question">
          <h4>What would you like to do?</h4>
          <div className="task-options">
            {tasks.map(([label], task) => {
              const Icon = icons[task];
              return choice(label, task === f.task, { task }, <Icon />);
            })}
          </div>
        </div>
      ) : (
        <>
          <div className="question">
            <h4>Price per pack</h4>
            <div className="choices">
              {[0, 25000, 50000, 100000].map((max) =>
                choice(max ? 'Up to ' + money(max) : 'Any price', max === f.max && !f.min, { max, min: 0 }),
              )}
            </div>
            <div className="range" role="group" aria-label="Custom price range in rupees">
              <label>
                Min ₹
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={100000}
                  value={f.min ? f.min / 100 : ''}
                  placeholder="0"
                  onChange={(e) => set({ ...f, min: Math.max(0, Math.round(Number(e.target.value) || 0)) * 100 })}
                />
              </label>
              <span aria-hidden="true">–</span>
              <label>
                Max ₹
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={100000}
                  value={f.max ? f.max / 100 : ''}
                  placeholder="Any"
                  onChange={(e) => set({ ...f, max: Math.max(0, Math.round(Number(e.target.value) || 0)) * 100 })}
                />
              </label>
            </div>
          </div>
          <div className="question">
            <h4>Collection</h4>
            <div className="choices">
              {choice('Essentials', f.essential, { essential: !f.essential })}
              {choice('Bulk 30 & 50 kg', f.big, { big: !f.big })}
              {choice('In stock', f.available, { available: !f.available })}
            </div>
          </div>
          <div className="question">
            <h4>Category</h4>
            <div className="choices">
              {Object.entries({ all: categories.all, ...departments }).map(([category, label]) =>
                choice(label, f.category === category, { category }),
              )}
            </div>
          </div>
        </>
      )}
    </Sheet>
  );
}
