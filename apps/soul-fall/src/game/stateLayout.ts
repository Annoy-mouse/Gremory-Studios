import { createLayout } from 'utils-layout';

export const { stateLayout, stateLayoutDerived } = createLayout({
	backgroundRatio: {
		normal: 2039 / 1000,
		portrait: 1242 / 2208,
	},
	mainSizesMap: {
		desktop: { width: 1422, height: 800 },
		tablet: { width: 1000, height: 1000 },
		landscape: { width: 1600, height: 900 },
		// phones: tight enough that a cell is about 40 px on a 412 x 915 screen (it was 24 px at 800 x 1422)
		portrait: { width: 470, height: 1040 },
	},
});
