import type { Meta, StoryObj } from '@storybook/html';

export type GameMode =
  | 'base'
  | 'twin'
  | 'chain'
  | 'bonus'
  | 'super'
  | 'strike'
  | 'maxornothing';

export interface GoldRushBoomtownArgs {
  skipLoader: boolean;
  openBuyMenu: boolean;
  autoTriggerMode: GameMode | 'none';
  bet: number;
  balance: number;
  turbo: boolean;
  anteOn: boolean;
  socialMode: boolean;
  viewportHeight: number;
}

const MODE_LABELS: Record<GameMode, string> = {
  base: 'Base Spin (1×)',
  twin: 'Twin Claim (25×)',
  chain: 'Boomtown Chain (50×)',
  bonus: 'Bonus (100×)',
  super: 'Super Bonus (300×)',
  strike: 'Strike Gold (500×)',
  maxornothing: 'Max or Nothing (1,000×)',
};

function buildIframeUrl(args: GoldRushBoomtownArgs): string {
  const params = new URLSearchParams();
  params.set('storybook', '1');
  if (args.skipLoader) params.set('skipLoader', '1');
  params.set('balance', String(args.balance));
  params.set('bet', String(args.bet));
  params.set('turbo', args.turbo ? '1' : '0');
  params.set('ante', args.anteOn ? '1' : '0');
  params.set('social', args.socialMode ? '1' : '0');
  if (args.openBuyMenu) params.set('openBuy', '1');
  else if (args.autoTriggerMode && args.autoTriggerMode !== 'none') {
    params.set('mode', args.autoTriggerMode);
  }
  return `./gold-rush-boomtown/index.html?${params.toString()}`;
}

function renderStory(args: GoldRushBoomtownArgs): HTMLElement {
  const wrap = document.createElement('div');
  wrap.style.cssText = [
    'display:flex',
    'flex-direction:column',
    'width:100%',
    `height:${Math.max(420, args.viewportHeight)}px`,
    'background:#120c08',
    'overflow:hidden',
    'font-family:system-ui,-apple-system,sans-serif',
  ].join(';');

  const toolbar = document.createElement('div');
  toolbar.style.cssText = [
    'display:flex',
    'align-items:center',
    'gap:8px',
    'padding:8px 12px',
    'background:rgba(10,9,14,0.92)',
    'border-bottom:1px solid rgba(255,255,255,0.16)',
    'flex-wrap:wrap',
    'flex-shrink:0',
  ].join(';');

  const badge = document.createElement('span');
  badge.textContent = 'Gremory Studios • Storybook Runner';
  badge.style.cssText =
    'color:#f6cf66;font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;margin-right:8px;';
  toolbar.appendChild(badge);

  const iframe = document.createElement('iframe');
  iframe.src = buildIframeUrl(args);
  iframe.title = 'Gold Rush Boomtown';
  iframe.allow = 'autoplay';
  iframe.style.cssText = 'flex:1 1 auto;width:100%;border:0;background:#120c08;';

  const send = (msg: Record<string, unknown>) => {
    iframe.contentWindow?.postMessage({ source: 'grb-storybook', ...msg }, '*');
  };

  const makeBtn = (label: string, onClick: () => void, accent = false) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.style.cssText = [
      'cursor:pointer',
      'border-radius:999px',
      'padding:4px 10px',
      'font-size:11px',
      'font-weight:700',
      'border:1px solid ' + (accent ? '#e0163f' : 'rgba(255,255,255,0.24)'),
      'background:' + (accent ? '#e0163f' : 'rgba(255,255,255,0.08)'),
      'color:#ffffff',
    ].join(';');
    b.addEventListener('click', onClick);
    return b;
  };

  (Object.keys(MODE_LABELS) as GameMode[]).forEach((mode) => {
    toolbar.appendChild(
      makeBtn(MODE_LABELS[mode], () => send({ type: 'play', mode }), mode === 'strike' || mode === 'maxornothing')
    );
  });
  toolbar.appendChild(makeBtn('Buy Menu', () => send({ type: 'openBuyMenu' })));
  toolbar.appendChild(makeBtn('Reset $10k', () => send({ type: 'configure', payload: { balance: 10000 } })));

  wrap.appendChild(toolbar);
  wrap.appendChild(iframe);
  return wrap;
}

const meta: Meta<GoldRushBoomtownArgs> = {
  title: 'Gremory Studios/Gold Rush Boomtown',
  render: (args) => renderStory(args),
  argTypes: {
    skipLoader: { control: 'boolean' },
    openBuyMenu: { control: 'boolean' },
    autoTriggerMode: {
      control: 'select',
      options: ['none', 'base', 'twin', 'chain', 'bonus', 'super', 'strike', 'maxornothing'],
    },
    bet: {
      control: 'select',
      options: [0.2, 0.4, 0.6, 1, 2, 5, 10, 20, 50, 100],
    },
    balance: { control: { type: 'number', min: 0, max: 100000, step: 100 } },
    turbo: { control: 'boolean' },
    anteOn: { control: 'boolean' },
    socialMode: { control: 'boolean' },
    viewportHeight: { control: { type: 'range', min: 480, max: 1080, step: 20 } },
  },
  args: {
    skipLoader: true,
    openBuyMenu: false,
    autoTriggerMode: 'none',
    bet: 1,
    balance: 10000,
    turbo: false,
    anteOn: false,
    socialMode: false,
    viewportHeight: 720,
  },
};

export default meta;
type Story = StoryObj<GoldRushBoomtownArgs>;

export const FullGameSplash: Story = {
  args: { skipLoader: false, autoTriggerMode: 'none' },
};

export const ReadyBoard: Story = {
  args: { skipLoader: true, autoTriggerMode: 'none' },
};

export const BuyBonusMenu: Story = {
  args: { skipLoader: true, openBuyMenu: true },
};

export const BaseSpin: Story = {
  args: { skipLoader: true, autoTriggerMode: 'base' },
};

export const BonusHunt2x: Story = {
  args: { skipLoader: true, anteOn: true, autoTriggerMode: 'base' },
};

export const TwinClaim25x: Story = {
  args: { skipLoader: true, autoTriggerMode: 'twin' },
};

export const BoomtownChain50x: Story = {
  args: { skipLoader: true, autoTriggerMode: 'chain' },
};

export const Bonus100x: Story = {
  args: { skipLoader: true, autoTriggerMode: 'bonus' },
};

export const SuperBonus300x: Story = {
  args: { skipLoader: true, autoTriggerMode: 'super' },
};

export const StrikeGold500x: Story = {
  args: { skipLoader: true, autoTriggerMode: 'strike' },
};

export const MaxOrNothing1000x: Story = {
  args: { skipLoader: true, autoTriggerMode: 'maxornothing' },
};

export const SocialMode: Story = {
  args: { skipLoader: true, socialMode: true, autoTriggerMode: 'none' },
};
