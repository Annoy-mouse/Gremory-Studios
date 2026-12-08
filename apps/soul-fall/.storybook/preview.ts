import { preview } from 'config-storybook';
import { stateI18nDerived } from 'state-shared';

// StoryLocale (components-storybook) activates English on its own copy of @lingui/core. In a static
// `storybook build` the engine's state-shared resolves a second copy (pnpm installs two), which stays
// without a locale, so the first number formatted (HUD balance, win amounts) throws
// "Invalid language tag" and the story never finishes. Activate English on the engine's copy too.
stateI18nDerived.init('en', {});

export default { ...preview };
