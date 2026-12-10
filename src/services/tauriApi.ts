import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import type { Game, NewGame } from "../types";
import type { SteamGame } from "../types/steam";

type ResizeDirection = "East" | "North" | "NorthEast" | "NorthWest" | "South" | "SouthEast" | "SouthWest" | "West";

export const windowAPI = {
    minimize: () => invoke<void>("window_minimize"),
    maximize: () => invoke<void>("window_toggle_maximize"),
    close: () => invoke<void>("window_close"),
    startResize: (direction: ResizeDirection) => getCurrentWindow().startResizeDragging(direction),
};

export const gameDB = {
    getAll: () => invoke<Game[]>("get_all_games"),
    add: (game: NewGame) => invoke<Game>("add_game", { input: game }),
    update: (game: Game) => invoke<Game>("update_game", { game }),
    delete: (id: string) => invoke<void>("delete_game", { id }),
};

export const steamAPI = {
    search: (query: string) => invoke<SteamGame[]>("steam_search", { query }),
    getDetails: (appId: string, searchImage?: string) => invoke<SteamGame | null>("steam_details", { appId, searchImage }),
};
