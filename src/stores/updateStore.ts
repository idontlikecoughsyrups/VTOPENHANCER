import { create } from 'zustand';
/** Holds the "apply update" callback when a new app version has been downloaded. */
export const useUpdateBanner = create<{ apply: (() => void) | null }>(() => ({ apply: null }));
