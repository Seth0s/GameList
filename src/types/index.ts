export interface Game {
    id: string;
    name: string;
    image: string;        // capa vertical (library_600x900)
    bannerImage?: string;  // banner de fundo (header.jpg)
    rating: number;
    dateFinished: string;
    genre?: string;        // gêneros separados por vírgula (ex: "Action, Adventure")
}

export type NewGame = Omit<Game, "id">;