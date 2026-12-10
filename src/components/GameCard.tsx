import { Game } from "../types";
import { fallbackImages } from "../constant/colors";

interface GameCardProps {
    game: Game;
    isDeleteMode: boolean;
    isActive?: boolean;
    onDelete: (id: string) => void;
    onSelect?: (gameId: string, imageUrl: string) => void;
    onEdit?: (game: Game) => void;
}

const safeDate = (date: string | null | undefined) => date || "Sem data";

export const GameCard = ({ game, isDeleteMode, isActive, onDelete, onSelect, onEdit }: GameCardProps) => {
    const handleSelect = () => {
        if (isDeleteMode) return;
        const imageUrl = game.bannerImage || game.image;
        if (imageUrl && onSelect) onSelect(game.id, imageUrl);
    };

    return (
        <div
            className={`game-card${isActive ? " active" : ""}`}
            onClick={handleSelect}
        >
            <img
                className="game-card-banner"
                src={game.bannerImage || fallbackImages.banner}
                alt=""
                aria-hidden="true"
                onError={(event) => {
                    if (event.currentTarget.src !== fallbackImages.banner) event.currentTarget.src = fallbackImages.banner;
                }}
            />
            <div className="game-card-shade" />

            <div className="game-card-body">
                <div className="game-card-cover">
                    <img
                        src={game.image || fallbackImages.cover}
                        alt={game.name}
                        loading="lazy"
                        onError={(event) => {
                            if (event.currentTarget.src !== fallbackImages.cover) event.currentTarget.src = fallbackImages.cover;
                        }}
                    />
                </div>

                <div className="game-card-copy">
                    <h3 className="game-card-title">{game.name}</h3>
                    <p className="game-card-genre">{game.genre || "Gênero não informado"}</p>
                    <div className="game-card-meta">
                        <span className="game-card-rating">
                            <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L3 9.6l6.2-.9L12 3Z" /></svg>
                            {Number(game.rating || 0).toFixed(1)}
                        </span>
                        <span className="game-card-date">
                            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M8 2v4M16 2v4M3 9h18" /></svg>
                            {safeDate(game.dateFinished)}
                        </span>
                    </div>
                </div>

                {isDeleteMode ? (
                    <button
                        type="button"
                        className="delete-game-button"
                        aria-label={`Remover ${game.name}`}
                        onClick={(event) => {
                            event.stopPropagation();
                            if (window.confirm(`Remover “${game.name}” da sua biblioteca?`)) onDelete(game.id);
                        }}
                    >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
                    </button>
                ) : (
                    <button type="button" className="delete-game-button" aria-label={`Editar ${game.name}`} onClick={(event) => { event.stopPropagation(); onEdit?.(game); }}>
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/></svg>
                    </button>
                )}
            </div>
        </div>
    );
};
