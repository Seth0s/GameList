import type { Game, NewGame } from "../types";
import { gameDB } from "./tauriApi";

export const GameService = {
    loadGames: (): Promise<Game[]> => gameDB.getAll(),
    addGame: (newGame: NewGame): Promise<Game> => gameDB.add(newGame),
    updateGame: (game: Game): Promise<Game> => gameDB.update(game),
    deleteGame: (id: string): Promise<void> => gameDB.delete(id),
};
