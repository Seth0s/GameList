import type { SteamGame } from "../types/steam";
import { steamAPI } from "./tauriApi";

export const SteamService = {
    searchGames: (query: string): Promise<SteamGame[]> => steamAPI.search(query),
    getGameDetails: (appId: string, searchImage?: string): Promise<SteamGame | null> =>
        steamAPI.getDetails(appId, searchImage),
};
