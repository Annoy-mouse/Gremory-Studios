import type { Preview } from '@storybook/html';

const preview: Preview = {
  parameters: {
    layout: 'fullscreen',
    backgrounds: {
      default: 'boomtown-night',
      values: [
        { name: 'boomtown-night', value: '#120c08' },
        { name: 'dark', value: '#0a090e' },
        { name: 'light', value: '#f5efe6' },
      ],
    },
    controls: {
      matchers: {
        date: /Date$/i,
      },
    },
  },
};

export default preview;
