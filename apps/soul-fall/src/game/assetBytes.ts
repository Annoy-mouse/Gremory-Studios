/**
 * An asset's bytes. The production build inlines every asset as a data: URL, and Stake's Content Security Policy
 * blocks data: URLs for fonts and media (font-src, media-src). Decoding the data: URL here needs no load at all, so
 * nothing is blocked; in development the asset is a file and is fetched.
 */
export const assetBytes = async (url: string): Promise<ArrayBuffer> => {
	if (url.startsWith('data:')) {
		const comma = url.indexOf(',');
		const meta = url.slice(5, comma);
		const body = url.slice(comma + 1);
		if (meta.endsWith(';base64')) {
			const bin = atob(body);
			const out = new Uint8Array(bin.length);
			for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
			return out.buffer;
		}
		return new TextEncoder().encode(decodeURIComponent(body)).buffer as ArrayBuffer;
	}
	return (await fetch(url)).arrayBuffer();
};
